import { createClient } from 'npm:@supabase/supabase-js@2';
import { recordQueryTelemetry } from "../_shared/queryTelemetry.ts";
import { corsFor } from "../_shared/cors.ts";
import { isUnsupported, localBodyFor, routeAction, translateParams } from './route.ts';
import { papeisDaAcao } from './acesso.ts';
import { requireRole } from "../_shared/auth.ts";
import {
  buildErrorBody,
  errorCodeForStatus,
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  jsonResponse,
  DEFAULT_VERSION,
  type ContractFieldError,
  type ContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { readLalamoveRateLimits, type LalamoveRateLimits } from "../_shared/lalamove-rate-limits.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

/**
 * Gateway Lalamove do Intelligence Hub.
 *
 * Etapa 19 do roteiro: nenhuma chave de proxy pode existir no bundle frontend.
 * Todo tráfego Lalamove (proxy unificado v3 + proxy UAPI) passa por aqui:
 *  - exige JWT válido do usuário autenticado;
 *  - injeta as chaves a partir de secrets do backend;
 *  - propaga um `x-request-id` para correlação ponta a ponta.
 */

/**
 * Item 698 (AI-12.1-reqid): UUID de correlacao aceito do front. Qualquer coisa
 * fora do formato UUID e descartada para nao injetar texto livre nos logs nem
 * no header devolvido ao cliente.
 */
function acceptRequestId(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v : undefined;
}

type Target = 'unified' | 'uapi';

interface GatewayRequest {
  target?: Target;
  action: string;
  params?: Record<string, string>;
  body?: unknown;
  method?: 'GET' | 'POST';
}

const TARGETS: Record<Target, { urlEnv: string; keyEnv: string }> = {
  unified: { urlEnv: 'LALAMOVE_UNIFIED_PROXY_URL', keyEnv: 'LALAMOVE_UNIFIED_PROXY_KEY' },
  uapi: { urlEnv: 'LALAMOVE_UAPI_PROXY_URL', keyEnv: 'LALAMOVE_UAPI_PROXY_KEY' },
};

const TIMEOUT_MS = 25_000;

interface RateLimitSnapshot extends LalamoveRateLimits {}

// Etapa 205 — leitura unica em `_shared/lalamove-rate-limits.ts`.
const extractRateLimits = readLalamoveRateLimits;

/**
 * Persistência best-effort da telemetria de rate limit. Nunca deve derrubar a
 * requisição principal — falhas são apenas logadas.
 */
async function recordRateLimits(
  snapshot: RateLimitSnapshot | null,
  context: { endpoint: string; method: string; status: number; requestId: string },
): Promise<void> {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey) return;
  // Sem headers e sem erro: nada relevante a registrar.
  if (!snapshot && context.status < 400) return;

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);
    const { error } = await admin.from('lalamove_rate_limits').insert({
      endpoint: context.endpoint,
      method: context.method,
      status: context.status,
      limit_total: snapshot?.limitTotal ?? null,
      limit_remaining: snapshot?.limitRemaining ?? null,
      limit_reset_at: snapshot?.limitResetAt ?? null,
      usage_ratio: snapshot?.usageRatio ?? null,
      request_id: context.requestId,
      raw_headers: snapshot?.raw ?? {},
    });
    if (error) console.error('[lalamove-gateway] rate limit insert failed', error.message);
  } catch (err) {
    console.error('[lalamove-gateway] rate limit telemetry error', err);
  }
}

/**
 * Etapa 27 — telemetria por endpoint em `query_telemetry` (best-effort).
 * Item 803: a gravacao em si saiu para `_shared/queryTelemetry.ts`, para que
 * `lalamove-api` e `lalamove-uapi` usem a mesma linha de tabela.
 */
function recordGatewayTelemetry(context: {
  action: string;
  durationMs: number;
  status: number;
  errorMessage?: string | null;
}): Promise<void> {
  return recordQueryTelemetry({
    operation: 'lalamove',
    tableName: 'lalamove_gateway',
    action: context.action,
    durationMs: context.durationMs,
    status: context.status,
    errorMessage: context.errorMessage ?? null,
  });
}

/**
 * Etapa 28 — alerta CRITICAL para falhas de autenticação (502 do proxy v3 e
 * `ret=10007` da UAPI), reaproveitando a deduplicação multi-canal existente.
 */
async function raiseAuthFailureAlert(context: {
  action: string;
  target: Target;
  detail: string;
  requestId: string;
}): Promise<void> {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey) return;

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);
    const dedupKey = `lalamove_auth_failure:${context.target}`;
    const { data, error } = await admin.rpc('claim_alert_notification', {
      p_dedup_key: dedupKey,
      p_alert_type: 'INTEGRATION_FAILURE',
      p_window_seconds: 900,
    });
    if (error) {
      console.error('[lalamove-gateway] dedup failed', error.message);
      return;
    }
    const shouldSend = Array.isArray(data) ? data[0]?.should_send : undefined;
    if (!shouldSend) return;

    await admin.from('alerts').insert({
      type: 'INTEGRATION_FAILURE',
      severity: 'CRITICAL',
      title: `Falha de autenticação Lalamove (${context.target})`,
      message: `A ação "${context.action}" falhou por autenticação: ${context.detail}. Renove o token e verifique o proxy.`,
      metadata: {
        subtype: 'LALAMOVE_AUTH_FAILURE',
        target: context.target,
        action: context.action,
        request_id: context.requestId,
      },
    });
  } catch (err) {
    console.error('[lalamove-gateway] auth alert error', err);
  }
}

/** Extrai o `ret` de respostas UAPI para detectar sessão expirada (10007). */
function extractUapiRet(parsed: unknown): number | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const ret = (parsed as Record<string, unknown>).ret;
  return typeof ret === 'number' ? ret : null;
}

Deno.serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "lalamove-gateway");
  if (contractRes) return contractRes;
  // Etapa 058: a origem é decidida por requisição. Antes vinha o `*` fixo do
  // helper do supabase-js, que liberava qualquer site a chamar o gateway com a
  // sessão de um usuário logado. `corsFor` só ecoa `Origin` de ALLOWED_ORIGINS.
  // Os cabeçalhos permitidos (inclusive `x-request-id`) já estão no helper.
  const json = (
    payload: unknown,
    status = 200,
    requestId?: string,
    version?: ContractVersion,
  ): Response =>
    // Etapa 35: o 200 também leva `x-contract-version`, além do `x-request-id`.
    jsonResponse(
      payload,
      status,
      {
        ...corsFor(req),
        ...(requestId ? { 'x-request-id': requestId } : {}),
      },
      version,
    );

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsFor(req) });
  }

  // Item 698 (AI-12.1-reqid): so aceita UUID do cliente; texto livre vira UUID novo.
  const requestId = acceptRequestId(req.headers.get('x-request-id')) ?? crypto.randomUUID();

  /**
   * Toda falha 4xx/5xx sai no envelope unico do contrato (code/message/fields),
   * igual ao 422 da validacao: antes cada status daqui saia como
   * `{ error: "texto" }`. O `requestId` continua no header `x-request-id` que o
   * `json` acima ja envia em todas estas respostas.
   */
  const erro = (message: string, status: number, fields: ContractFieldError[] = []): Response =>
    json(
      buildErrorBody(errorCodeForStatus(status), message, fields, DEFAULT_VERSION),
      status,
      requestId,
    );

  try {
    // ── 1. Autenticação obrigatória ────────────────────────────────────────
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return erro('Unauthorized', 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return erro('Unauthorized', 401);
    }

    // ── 2. Validação de entrada (contrato: 422 no formato único + v1/v2) ───
    const contractVersion = resolveContractVersion(req);
    trackContractUsage('lalamove-gateway', contractVersion);
    const contractHeaders = { ...corsFor(req), 'x-request-id': requestId };
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, contractHeaders);
    const contract = validateContract(
      getSchema('lalamove-gateway', contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, contractHeaders);

    const payload = contract.data as GatewayRequest;
    const target: Target = payload.target === 'uapi' ? 'uapi' : 'unified';
    const action = payload.action.trim();

    // Sessao valida nao basta: cada acao tem os seus papeis, e a que nao esta na tabela e recusada.
    const papeis = papeisDaAcao(action);
    if (!papeis) return erro(`Ação "${action}" não é reconhecida`, 400);
    const acesso = await requireRole(req, papeis, contractHeaders);
    if (acesso.error) return acesso.error;

    const { urlEnv, keyEnv } = TARGETS[target];
    const baseUrl = Deno.env.get(urlEnv);
    const proxyKey = Deno.env.get(keyEnv);

    // ── 3. Montagem da URL de destino ──────────────────────────────────────
    // O proxy externo é opcional: quando os secrets não estão definidos
    // (é o caso da produção), a ação é atendida pelas edges locais.
    let url: URL;
    let forwardHeaders: Record<string, string> = {};
    /** Corpo enviado à edge local; o proxy externo recebe tudo por query. */
    let localBody: Record<string, unknown> | undefined;

    if (baseUrl && proxyKey) {
      url = new URL(baseUrl);
      // Etapa 051: params do chamador primeiro, reservados DEPOIS — a ordem
      // inversa deixava `params.key`/`params.action` sobrescreverem o que o
      // gateway decidiu.
      for (const [k, v] of Object.entries(translateParams(payload.params ?? {}))) {
        url.searchParams.set(k, v);
      }
      url.searchParams.set('key', proxyKey);
      url.searchParams.set('action', action);
    } else {
      const routed = routeAction(target, action);
      if (routed === null) {
        return erro(`Ação "${action}" não é reconhecida`, 400);
      }
      if (isUnsupported(routed)) {
        return erro(routed.reason, 501, [
          { field: 'action', message: action, code: 'detail' },
        ]);
      }
      const functionsBase = Deno.env.get('SUPABASE_URL');
      if (!functionsBase) {
        return erro('SUPABASE_URL ausente no ambiente da função', 500);
      }
      url = new URL(`${functionsBase}/functions/v1/${routed.fn}`);
      url.searchParams.set('action', routed.action);
      for (const [k, v] of Object.entries(translateParams(payload.params ?? {}))) {
        url.searchParams.set(k, v);
      }
      for (const [k, v] of Object.entries(routed.query ?? {})) {
        url.searchParams.set(k, v);
      }
      // a edge de destino exige JWT: repassamos o do chamador, já validado acima
      forwardHeaders = { Authorization: authHeader };

      // A edge lê `action` da query e o resto do payload do JSON. A paginação
      // chega na query (contrato do cliente) e é traduzida para o corpo que a
      // edge entende: `limit`/`last_id` em `list-orders` (cursor), e
      // `page_no`/`page_size` nas demais ações da UAPI.
      localBody = localBodyFor(routed.action, payload.params ?? {});
    }

    const requestBody =
      localBody !== undefined
        ? { ...(payload.body as Record<string, unknown> | undefined), ...localBody }
        : payload.body;
    const method = payload.method === 'POST' || requestBody !== undefined ? 'POST' : 'GET';

    // ── 4. Chamada com deadline ────────────────────────────────────────────
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const startedAt = Date.now();

    let upstream: Response;
    try {
      upstream = await fetch(url.toString(), {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-request-id': requestId,
          ...forwardHeaders,
        },
        body: method === 'POST' ? JSON.stringify(requestBody ?? {}) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      const failureMessage = aborted
        ? 'Tempo limite excedido ao contatar a Lalamove'
        : 'Falha de rede ao contatar a Lalamove';
      await recordGatewayTelemetry({
        action,
        durationMs: Date.now() - startedAt,
        status: aborted ? 504 : 502,
        errorMessage: failureMessage,
      });
      return erro(failureMessage, aborted ? 504 : 502);
    }
    clearTimeout(timer);
    const durationMs = Date.now() - startedAt;

    // ── 5. Telemetria de rate limit (Etapa 14) ─────────────────────────────
    const rateLimits = extractRateLimits(upstream.headers);
    await recordRateLimits(rateLimits, {
      endpoint: action,
      method,
      status: upstream.status,
      requestId,
    });

    const text = await upstream.text();
    let parsed: unknown;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      await recordGatewayTelemetry({
        action,
        durationMs,
        status: 502,
        errorMessage: 'Resposta inválida do proxy Lalamove',
      });
      return erro('Resposta inválida do proxy Lalamove', 502, [
        { field: 'status', message: String(upstream.status), code: 'detail' },
      ]);
    }

    // ── 6. Etapa 27/28 — telemetria por endpoint e alerta de auth ──────────
    const uapiRet = extractUapiRet(parsed);
    const isAuthFailure =
      (upstream.status === 401 || upstream.status === 502) || uapiRet === 10007 || uapiRet === 10001;

    await recordGatewayTelemetry({
      action,
      durationMs,
      status: upstream.ok && !uapiRet ? 200 : upstream.status,
      errorMessage: upstream.ok
        ? uapiRet && uapiRet !== 0
          ? `UAPI ret=${uapiRet}`
          : null
        : `HTTP ${upstream.status}`,
    });

    if (isAuthFailure) {
      await raiseAuthFailureAlert({
        action,
        target,
        detail: uapiRet ? `UAPI ret=${uapiRet}` : `HTTP ${upstream.status}`,
        requestId,
      });
    }

    if (!upstream.ok) {
      return erro(
        `Proxy error: ${upstream.status}`,
        upstream.status >= 500 ? 502 : upstream.status,
        [{ field: 'status', message: String(upstream.status), code: 'detail' }],
      );

    }

    return json(parsed, 200, requestId);
  } catch (err) {
    // err.message pode carregar env ausente, URL interna ou detalhe de driver de
    // banco. O requestId liga a reclamacao do usuario ao log do servidor.
    console.error('[lalamove-gateway] falha nao prevista', requestId, err instanceof Error ? err.message : err);
    return erro('Erro interno no gateway', 500);
  }
});
