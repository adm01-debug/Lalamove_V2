import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { corsFor } from "../_shared/cors.ts";
import {
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  jsonResponse,
  DEFAULT_VERSION,
  type ContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { buildUapiRefreshRequest, parseUapiRefreshResponse } from "./uapi-direct.ts";
import { evaluateResourceFreshness, evaluateSnapshotHealth } from "./snapshot-watchdog.ts";
import { evaluateWalletBalance, evaluateWebhookSilence } from "./integration-watchdog.ts";
import type { WalletBalance, WebhookSilence } from "./integration-watchdog.ts";
import { hasUsableRefreshToken } from "./session-renewal.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { requireCronCaller } from "../_shared/dispatcher.ts";

/**
 * Etapa 24 — Auto-refresh do token UAPI com fallback.
 *
 * O token UAPI vive ~24 h e o refresh é de uso único. Este worker roda de hora
 * em hora (pg_cron) e:
 *  1. lê a sessão ativa e sua idade;
 *  2. renova quando passa de 20 h (janela segura);
 *  3. usa um claim de deduplicação para evitar duas renovações simultâneas
 *     (o refresh de uso único seria queimado por uma corrida);
 *  4. dispara alerta CRITICAL quando a janela é perdida ou o refresh falha.
 */

const REFRESH_AFTER_HOURS = 20;
const EXPIRY_HOURS = 24;
const CLAIM_WINDOW_SECONDS = 1_800; // 30 min entre tentativas
const ALERT_DEDUP_WINDOW_SECONDS = 86_400; // 1 aviso/dia por condicao (repeticao vira contador)
const TIMEOUT_MS = 25_000;
// O coletor roda a cada 30 min e o snapshot vale 6 h (`SNAPSHOT_TTL_HOURS`).
// 2 h sem coleta ainda deixa 4 h de margem antes de o painel passar a receber
// o erro cru do gateway.
const SNAPSHOT_STALE_MINUTES = 120;

// Item 560: a Lalamove pode desligar o webhook do lado dela e nada quebra do
// nosso — os pedidos simplesmente param de atualizar. 6 h e a mesma janela do
// coletor (`SNAPSHOT_TTL_HOURS`), curta o bastante para reagir no mesmo turno.
const WEBHOOK_SILENCE_MINUTES = 360;
// Mesmo limite que o webhook usa para saldo baixo (50 unidades da moeda),
// expresso na escala do snapshot, que vem em fen: 50 x 100.
const WALLET_LOW_FEN = 5000;

// O proxy externo nunca existiu em produção; a checagem é a mesma nos dois
// pontos que decidem se dá para renovar sem o navegador.
function proxyConfigured(): boolean {
  return Boolean(
    Deno.env.get('LALAMOVE_UNIFIED_PROXY_URL') && Deno.env.get('LALAMOVE_UNIFIED_PROXY_KEY'),
  );
}

interface ActiveToken {
  access_token: string;
  refresh_token: string;
  user_fid: string | null;
  token_age_hours: number;
  needs_refresh: boolean;
}

type Admin = SupabaseClient;

// Condicao que deixou de existir fecha o proprio alerta. A deduplicacao de
// `claim_alert_notification` limita a 1 aviso/24 h por condicao, mas nao impede
// o acumulo diario: 21 dias de sessao UAPI morta viraram 76 alertas abertos
// para 4 sintomas do mesmo problema. `p_since` e o instante da coleta que
// acabou de dar certo — alerta cuja ultima ocorrencia e anterior a ele esta
// resolvido (se voltar depois, o alerta novo fica aberto normalmente).
const TITULOS_QUE_A_COLETA_SAUDAVEL_RESOLVE = [
  'Token UAPI expirado',
  'Sessão UAPI sem renovação automática',
  'Snapshot UAPI desatualizado',
  'Snapshot UAPI incompleto',
  'Coleta UAPI falhou',
  'Nenhuma sessão UAPI ativa',
];

async function closeResolvedAlerts(admin: Admin, since: string): Promise<void> {
  try {
    const { error } = await admin.rpc('resolve_alerts_por_titulo', {
      p_alert_type: 'INTEGRATION_FAILURE',
      p_titles: TITULOS_QUE_A_COLETA_SAUDAVEL_RESOLVE,
      p_since: since,
      p_resolved_by: 'collector-healthy',
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    // Nunca derrubar o worker por causa da faxina de alertas.
    console.error('fechar alertas resolvidos falhou', String(error));
  }
}

// Repeticao de uma condicao ja avisada nao abre alerta novo: incrementa o
// contador do aviso em aberto para o painel mostrar "1 alerta, N repeticoes".
async function bumpOpenAlert(admin: Admin, title: string, occurrenceCount: number): Promise<void> {
  const { data: open } = await admin
    .from('alerts')
    .select('id, metadata')
    .eq('type', 'INTEGRATION_FAILURE')
    .eq('title', title)
    .eq('is_dismissed', false)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!open) return;

  const meta = (open.metadata ?? {}) as Record<string, unknown>;
  await admin
    .from('alerts')
    .update({
      metadata: {
        ...meta,
        repeats: Number(meta.repeats ?? 0) + 1,
        occurrence_count: occurrenceCount || Number(meta.occurrence_count ?? 0) + 1,
        last_seen_at: new Date().toISOString(),
      },
    })
    .eq('id', open.id);
}

async function raiseAlert(
  admin: Admin,
  severity: 'CRITICAL' | 'WARNING',
  title: string,
  message: string,
  metadata: Record<string, unknown>,
  subtype = 'UAPI_TOKEN_REFRESH',
): Promise<void> {
  const dedupKey = `uapi_token_refresh:${severity}:${title}`;
  const { data: claim } = await admin.rpc('claim_alert_notification', {
    p_dedup_key: dedupKey,
    p_alert_type: 'INTEGRATION_FAILURE',
    p_window_seconds: ALERT_DEDUP_WINDOW_SECONDS,
  });

  const row = Array.isArray(claim) ? claim[0] : claim;
  const shouldSend = row?.should_send;

  if (shouldSend === false) {
    await bumpOpenAlert(admin, title, Number(row?.occurrence_count ?? 0));
    return;
  }

  await admin.from('alerts').insert({
    type: 'INTEGRATION_FAILURE',
    severity,
    title,
    message,
    metadata: { subtype, ...metadata },
  });
}

// A renovacao do token nao e o unico jeito de a carteira/extrato/cupons/frota
// pararem: se a coleta por navegador morrer (perfil expirado, gateway novo,
// tarefa agendada removida), o snapshot envelhece em silencio ate a edge
// `lalamove-uapi` parar de servir (`expires_at`) e o painel voltar ao erro do
// gateway, sem ninguem ser avisado. Este watchdog roda de hora em hora junto do
// worker e transforma esse silencio em alerta.
async function checkSnapshotFreshness(admin: Admin): Promise<number | null> {
  try {
    const { data, error } = await admin
      .from('lalamove_uapi_snapshot')
      .select('resource, updated_at');

    if (error) throw new Error(error.message);

    const rows = (data ?? []) as { resource: string; updated_at: string }[];
    const newest = rows.reduce<{ updated_at: string } | null>((acc, row) => {
      if (!acc) return row;
      return new Date(row.updated_at).getTime() > new Date(acc.updated_at).getTime() ? row : acc;
    }, null);
    const updatedAt = newest?.updated_at ?? null;
    const health = evaluateSnapshotHealth(updatedAt, Date.now(), SNAPSHOT_STALE_MINUTES);

    // Frescor global esconde tela congelada: qualquer recurso gravado move o
    // `max(updated_at)`. A regra por recurso nomeia qual tela parou de ser
    // coletada (carteira, extrato, cupons, pedidos ou frota).
    const freshness = evaluateResourceFreshness(rows, Date.now(), SNAPSHOT_STALE_MINUTES);
    const frozenResources = [
      ...freshness.missing.map((resource) => `${resource} (nunca coletado)`),
      ...freshness.stale.map(({ resource, ageMinutes }) => `${resource} (${Math.round(ageMinutes)} min)`),
    ];

    if (frozenResources.length > 0) {
      await raiseAlert(
        admin,
        'CRITICAL',
        'Snapshot UAPI incompleto',
        `A coleta está desatualizada ou ausente para: ${frozenResources.join(', ')}. As telas que dependem desses recursos mostram erro do gateway até a próxima coleta bem-sucedida. Verifique a tarefa agendada LalamoveUapiCollector.`,
        {
          frozen_resources: frozenResources,
          missing: freshness.missing,
          stale: freshness.stale,
          stale_after_minutes: SNAPSHOT_STALE_MINUTES,
        },
        'UAPI_SNAPSHOT_INCOMPLETE',
      );
    }

    if (health.healthy) return health.ageMinutes;

    await raiseAlert(
      admin,
      'CRITICAL',
      'Snapshot UAPI desatualizado',
      health.reason === 'stale'
        ? `A coleta da UAPI não grava nada há ${Math.round(health.ageMinutes as number)} min (última: ${updatedAt}). Carteira, extrato, cupons e frota estão congelados e passam a dar erro quando o snapshot vencer. Verifique a tarefa agendada LalamoveUapiCollector.`
        : 'O snapshot da UAPI está vazio: carteira, extrato, cupons e frota não têm de onde ser servidos. Verifique a tarefa agendada LalamoveUapiCollector.',
      {
        last_updated_at: updatedAt,
        age_minutes: health.ageMinutes,
        stale_after_minutes: SNAPSHOT_STALE_MINUTES,
      },
      'UAPI_SNAPSHOT_STALE',
    );

    return health.ageMinutes;
  } catch (err) {
    // Watchdog nao pode derrubar o worker de refresh.
    console.error('watchdog do snapshot falhou:', err instanceof Error ? err.message : err);
    return null;
  }
}

// O webhook e o unico caminho pelo qual a Lalamove nos avisa de mudanca de
// status. Se ele parar (desligado do lado dela, URL trocada, secret rotacionado),
// nao ha erro para alertar: o pedido fica no status antigo para sempre.
async function checkWebhookSilence(admin: Admin): Promise<WebhookSilence> {
  try {
    const { data, error } = await admin
      .from('webhook_events')
      .select('received_at')
      .order('received_at', { ascending: false })
      .limit(1);

    if (error) throw new Error(error.message);

    const lastReceivedAt = (data?.[0] as { received_at?: string } | undefined)?.received_at ?? null;
    const silence = evaluateWebhookSilence(lastReceivedAt, Date.now(), WEBHOOK_SILENCE_MINUTES);

    if (!silence.silent) return silence;

    await raiseAlert(
      admin,
      'CRITICAL',
      'Webhook da Lalamove silencioso',
      silence.reason === 'never'
        ? `Nenhum evento de webhook foi recebido até agora. Sem ele, mudança de status de pedido não chega e os pedidos ficam parados no status antigo. Confira se o webhook está ativo no portal da Lalamove e se a URL aponta para \`lalamove-webhook\`.`
        : `Nenhum evento de webhook há ${Math.round(silence.ageMinutes as number)} min (último: ${lastReceivedAt}). Se a Lalamove desativou o webhook, os pedidos param de atualizar sem nenhum erro aparecer. Confira o cadastro do webhook no portal.`,
      {
        last_received_at: lastReceivedAt,
        age_minutes: silence.ageMinutes,
        silence_after_minutes: WEBHOOK_SILENCE_MINUTES,
      },
      'WEBHOOK_SILENT',
    );

    return silence;
  } catch (err) {
    console.error('watchdog do webhook falhou:', err instanceof Error ? err.message : err);
    return { silent: false, ageMinutes: null, reason: 'fresh', lastReceivedAt: null };
  }
}

// Saldo baixo só era avisado quando chegava evento `WALLET_BALANCE_CHANGED` —
// conta que para de gastar (ou evento que para de chegar) nunca avisava saldo
// acabando. O snapshot já traz `data.balance_fen` a cada coleta, então basta ler.
// Só roda com coleta fresca: saldo velho alertaria para sempre sem dado novo.
async function checkWalletBalance(admin: Admin, collectorHealthy: boolean): Promise<WalletBalance> {
  const vazio: WalletBalance = { balanceFen: null, low: false };
  if (!collectorHealthy) return vazio;

  try {
    const { data, error } = await admin
      .from('lalamove_uapi_snapshot')
      .select('payload')
      .eq('resource', 'wallet_balance')
      .order('collected_at', { ascending: false })
      .limit(1);

    if (error) throw new Error(error.message);

    const payload = (data?.[0] as { payload?: unknown } | undefined)?.payload ?? null;
    const saldo = evaluateWalletBalance(payload, WALLET_LOW_FEN);

    if (!saldo.low) return saldo;

    await raiseAlert(
      admin,
      'WARNING',
      'Saldo Lalamove baixo',
      `O saldo do portal está em ${(saldo.balanceFen as number) / 100} (limite de aviso: ${WALLET_LOW_FEN / 100}). Sem recarga, a criação de pedidos pode ser recusada por falta de saldo.`,
      { balance_fen: saldo.balanceFen, low_fen: WALLET_LOW_FEN },
      'WALLET_LOW_BALANCE',
    );

    return saldo;
  } catch (err) {
    console.error('watchdog de saldo falhou:', err instanceof Error ? err.message : err);
    return vazio;
  }
}

Deno.serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "lalamove-token-refresh");
  if (contractRes) return contractRes;
  // Etapa 058: origem decidida por requisição — antes era o `*` fixo do helper
  // do supabase-js, que liberava qualquer site a chamar a função.
  const json = (payload: unknown, status = 200): Response =>
    // Etapa 35: o 200 também leva `x-contract-version`. A edge é chamada por
    // cron, sem header — `resolveContractVersion` devolve a default (v1).
    jsonResponse(payload, status, corsFor(req), DEFAULT_VERSION);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsFor(req) });
  }

  // Item 769: o refresh da UAPI e de uso unico. Qualquer funcionario logado
  // podia disparar a renovacao e queimar o token — derrubando carteira e
  // extrato. So o agendador (ou service_role) chama, como ja acontece com as
  // demais rotinas de cron.
  const semPermissao = await requireCronCaller(req);
  if (semPermissao) return semPermissao;

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    // Contrato de entrada (formato único de erro 422 + versão v1/v2):
    // supabase/functions/_shared/contract.ts e _shared/schemas.ts.
    const contractVersion = resolveContractVersion(req);
    trackContractUsage("lalamove-token-refresh", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("lalamove-token-refresh", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));

    // ── 0. Watchdog do snapshot (independe da sessão) ──────────────────────
    const snapshotAgeMinutes = await checkSnapshotFreshness(admin);
    // Idade do token sozinha não é sintoma: o token pode continuar aceito bem
    // depois das 24 h previstas. Quem mede saúde de verdade é o snapshot — se a
    // coleta está fresca, carteira/extrato/cupons/frota estão funcionando e não
    // há nada a avisar.
    const collectorHealthy =
      snapshotAgeMinutes !== null && snapshotAgeMinutes <= SNAPSHOT_STALE_MINUTES;

    // ── 0b. Watchdog do webhook e do saldo ─────────────────────────────────
    // Independentes da sessão: webhook parado e saldo acabando não têm erro
    // próprio para alertar, então precisam ser medidos.
    await checkWebhookSilence(admin);
    await checkWalletBalance(admin, collectorHealthy);

    // Coleta saudavel = carteira/extrato/cupons/frota voltaram. Tudo que foi
    // avisado antes desta coleta esta resolvido e sai da tela.
    if (collectorHealthy) {
      await closeResolvedAlerts(admin, new Date().toISOString());
    }

    // ── 1. Sessão ativa ────────────────────────────────────────────────────
    const { data: sessions, error: sessionError } = await admin
      .from('lalamove_uapi_sessions')
      .select('id, token_obtained_at, last_refreshed_at, is_active, access_token, refresh_token')
      .eq('is_active', true)
      .limit(1);

    if (sessionError) throw new Error(sessionError.message);

    const session = sessions?.[0] as
      | {
        id: string;
        token_obtained_at: string;
        last_refreshed_at: string | null;
        access_token: string;
        refresh_token: string;
      }
      | undefined;

    if (!session) {
      await raiseAlert(
        admin,
        'CRITICAL',
        'Nenhuma sessão UAPI ativa',
        'Não há sessão UAPI ativa cadastrada. Carteira, histórico e cupons estão indisponíveis. Siga o runbook para re-login manual.',
        {},
      );
      return json({ ok: false, reason: 'no_active_session' }, 200);
    }

    const referenceAt = session.last_refreshed_at ?? session.token_obtained_at;
    const ageHours = (Date.now() - new Date(referenceAt).getTime()) / 3_600_000;
    const hasRefreshToken = hasUsableRefreshToken(session.refresh_token);

    // ── 1b. Sessão sem renovação automática ────────────────────────────────
    // O coletor toca `last_refreshed_at` a cada ciclo, então a idade acima fica
    // baixa e o early-return da etapa 3 esconderia este aviso para sempre. Sem
    // refresh_token (e sem proxy) não existe renovação possível: quando o
    // perfil do navegador expirar, a coleta para e carteira/extrato/cupons/
    // frota congelam até alguém fazer login manual.
    if (!proxyConfigured() && !hasRefreshToken) {
      await raiseAlert(
        admin,
        'WARNING',
        'Sessão UAPI sem renovação automática',
        'A sessão UAPI ativa não tem refresh_token utilizável. A renovação depende do perfil do navegador do coletor: se ele expirar, carteira, extrato, cupons e frota param e só um login manual recupera.',
        {
          session_id: session.id,
          refresh_token_length: (session.refresh_token ?? '').trim().length,
          last_refreshed_at: session.last_refreshed_at,
        },
      );
    }

    // ── 2. Janela perdida → alerta imediato ────────────────────────────────
    if (ageHours >= EXPIRY_HOURS) {
      if (collectorHealthy) {
        return json({
          ok: true,
          refreshed: false,
          reason: 'collector_healthy',
          age_hours: Number(ageHours.toFixed(2)),
        });
      }
      await raiseAlert(
        admin,
        'CRITICAL',
        'Token UAPI expirado',
        `A sessão UAPI passou de ${EXPIRY_HOURS} h sem renovação (idade: ${ageHours.toFixed(1)} h). O refresh de uso único provavelmente não é mais válido — re-login manual necessário.`,
        { session_id: session.id, age_hours: Number(ageHours.toFixed(2)) },
      );
      return json({ ok: false, reason: 'expired', age_hours: ageHours }, 200);
    }

    // ── 3. Ainda dentro da janela segura ───────────────────────────────────
    if (ageHours < REFRESH_AFTER_HOURS) {
      return json({ ok: true, refreshed: false, age_hours: Number(ageHours.toFixed(2)) });
    }

    // ── 4. Claim anti-corrida (refresh é de uso único) ─────────────────────
    const { data: claim } = await admin.rpc('claim_alert_notification', {
      p_dedup_key: `uapi_token_refresh_attempt:${session.id}`,
      p_alert_type: 'INTEGRATION_FAILURE',
      p_window_seconds: CLAIM_WINDOW_SECONDS,
    });
    const mayRefresh = Array.isArray(claim) ? claim[0]?.should_send : claim?.should_send;
    if (mayRefresh === false) {
      return json({ ok: true, refreshed: false, reason: 'already_claimed' });
    }

    // ── 5. Renovação: proxy externo quando configurado, UAPI direta caso ────
    // Os secrets do proxy nunca existiram em produção. A via direta também não
    // funciona: o gateway responde `ret 10010 "Gateway signature error"` a
    // qualquer chamada feita fora de uma página de web.lalamove.com, com ou sem
    // refresh_token. Quem renova de verdade é o coletor
    // (scripts/uapi-collector/collect.mjs), que chama `_m=refresh_token` dentro
    // da página; este worker só vigia. Sem refresh_token, tentar aqui é falha
    // certa — melhor registrar e deixar o watchdog do snapshot falar.
    const useProxy = proxyConfigured();
    const baseUrl = Deno.env.get('LALAMOVE_UNIFIED_PROXY_URL');
    const proxyKey = Deno.env.get('LALAMOVE_UNIFIED_PROXY_KEY');

    if (!useProxy && !hasRefreshToken) {
      console.log('sem refresh_token e sem proxy: renovação depende do coletor');
      return json({
        ok: true,
        refreshed: false,
        reason: 'no_refresh_token',
        age_hours: Number(ageHours.toFixed(2)),
      });
    }

    const url = useProxy ? new URL(baseUrl!) : null;
    if (url && proxyKey) {
      url.searchParams.set('key', proxyKey);
      url.searchParams.set('action', 'refresh_token');
    }
    const direct = useProxy
      ? null
      : buildUapiRefreshRequest(session.access_token, session.refresh_token);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let ok = false;
    let detail = '';
    let renewedTokens: { accessToken: string; refreshToken: string } | null = null;

    try {
      const resp = direct
        ? await fetch(direct.url, {
          method: 'POST',
          headers: direct.headers,
          body: direct.body,
          signal: controller.signal,
        })
        : await fetch(url!.toString(), {
          headers: { 'x-request-id': crypto.randomUUID() },
          signal: controller.signal,
        });
      const text = await resp.text();
      ok = resp.ok;
      detail = text.slice(0, 500);
      if (direct) {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(text);
        } catch {
          ok = false;
        }
        if (ok) {
          const result = parseUapiRefreshResponse(parsed, session.refresh_token);
          ok = result.ok;
          detail = result.detail;
          if (ok && result.accessToken && result.refreshToken) {
            renewedTokens = { accessToken: result.accessToken, refreshToken: result.refreshToken };
          }
        }
      } else if (ok) {
        try {
          const parsed = JSON.parse(text) as { ok?: boolean; error?: string };
          if (parsed.ok === false) {
            ok = false;
            detail = parsed.error ?? detail;
          }
        } catch {
          // resposta não-JSON do proxy: trata como sucesso silencioso
        }
      }
    } catch (err) {
      ok = false;
      detail = err instanceof Error ? err.message : 'erro desconhecido';
    } finally {
      clearTimeout(timer);
    }

    if (!ok) {
      await raiseAlert(
        admin,
        'CRITICAL',
        'Falha ao renovar token UAPI',
        `A renovação automática falhou com ${ageHours.toFixed(1)} h de idade. Restam ~${(EXPIRY_HOURS - ageHours).toFixed(1)} h antes da expiração. Detalhe: ${detail}`,
        { session_id: session.id, age_hours: Number(ageHours.toFixed(2)), detail, via: useProxy ? 'proxy' : 'uapi_direta' },
      );
      return json({ ok: false, reason: 'refresh_failed', detail }, 200);
    }

    // O proxy grava a sessão por conta própria; na via direta somos nós.
    const patch: Record<string, unknown> = {
      last_refreshed_at: new Date().toISOString(),
      refresh_method: 'auto',
    };
    if (renewedTokens) {
      patch.access_token = renewedTokens.accessToken;
      patch.refresh_token = renewedTokens.refreshToken;
      patch.token_obtained_at = new Date().toISOString();
      patch.token_expires_at = new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000).toISOString();
    }

    await admin.from('lalamove_uapi_sessions').update(patch).eq('id', session.id);

    return json({
      ok: true,
      refreshed: true,
      age_hours: Number(ageHours.toFixed(2)),
      via: useProxy ? 'proxy' : 'uapi_direta',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro desconhecido';
    await raiseAlert(admin, 'CRITICAL', 'Erro no worker de refresh UAPI', message, {});
    return json({ ok: false, error: message }, 500);
  }
});
