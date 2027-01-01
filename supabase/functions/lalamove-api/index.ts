import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { statusDaBorda } from "./borda.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { logger } from "../_shared/logger.ts";
import { persistOrderCoordinates, stopsCoords } from './coordinates.ts';
import { persistStopProofs } from './proofsSync.ts';
import { upsertDriverPosition } from './driverPosition.ts';
import { geocodeOrderFallback } from './geocode-fallback.ts';
import { AUTH_FAILURE_LABEL, isAuthFailureStatus } from './authFailure.ts';
import { descreverClockSkew, medirClockSkew, type ClockSkew } from './clockSkew.ts';
import {
  authorizationHeader,
  bodyForSignature,
  generateSignature,
} from './signature.ts';
import {
  buildErrorBody,
  errorCodeForStatus,
  jsonResponse,
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { requireRole } from "../_shared/auth.ts";
import { recordQueryTelemetry } from "../_shared/queryTelemetry.ts";

import { corsFor } from "../_shared/cors.ts";
import { checkNetworkAccess, mensagemDeRecusa, type NetworkAccess } from "../_shared/networkGuard.ts";
import { TIMEOUT_CURTO_MS } from "../_shared/httpTimeout.ts";
import { sanitizeSpecialRequests } from "../_shared/specialRequests.ts";
import { ACOES_COM_TELEFONE, completarTelefones, ocultarTelefones } from "./telefoneRestrito.ts";
import { normalizePhone } from "../_shared/phone.ts";
import { notifyDriver } from "../_shared/messaging/notify-driver.ts";
import { decideTransition, mapLalamoveStatus } from "../_shared/orderStatus.ts";
import { STATUS_LIVE } from "../_shared/order-status-vocabulary.ts";
import { statusDaImportacao } from "./statusImportacao.ts";
import { publicarTransicao } from "../_shared/corridaEventos.ts";
import { lerPedidoCorrida } from "../_shared/pedidoCorrida.ts";
import { readLalamoveRateLimitsFromRecord } from "../_shared/lalamove-rate-limits.ts";
import { calcularEsperaDeCota, type CotaRegistrada } from "./cotaPreventiva.ts";
import { descreverCotacao, QUOTATION_TTL_MS } from "./cotacaoPersistida.ts";
import { compararCotacoes } from "./compararCotacao.ts";
import { enfileirarNotificacao } from "../lalamove-webhook/notificationQueue.ts";
import { toServiceTypeColumn, toVehicleTypeEnum } from "../_shared/vehicleType.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { montarCorpoDeCotacao, montarCorpoDePedido } from "./corpoRequisicao.ts";
import {
  CircuitoIntegracao,
  FLAGS_INTEGRACAO,
  integracaoAtiva,
  statusDeQueda,
  type LeitorFlag,
} from "../_shared/resilienciaIntegracao.ts";

// Cidade da operacao: Brasilia. Mesmo id que a sessao UAPI usa (`CITY_ID`).
const CITY_ID = '21001';
const LALAMOVE_API_KEY = Deno.env.get('LALAMOVE_API_KEY');
const LALAMOVE_API_SECRET = Deno.env.get('LALAMOVE_API_SECRET');
const LALAMOVE_BASE_URL = (Deno.env.get('LALAMOVE_BASE_URL') || 'https://rest.lalamove.com').replace(/\/+$/, '');
const LALAMOVE_MARKET = 'BR';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Admin client for internal writes (telemetry, rate limits) — bypasses RLS safely.
/**
 * Item 803: o gateway ja gravava `query_telemetry` por endpoint; criar, cancela
 * e consultar pedido saem por aqui e nao deixavam rastro. Best-effort.
 */
function recordEndpointTelemetry(
  endpoint: string,
  startedAt: number,
  status: number,
  errorMessage?: string | null,
): void {
  void recordQueryTelemetry({
    operation: 'lalamove',
    tableName: 'lalamove_api',
    action: endpoint,
    durationMs: Date.now() - startedAt,
    status,
    errorMessage,
  });
}

/**
 * Item 846 (F-8) - alerta gravado em `alerts` sem ninguem ser avisado.
 *
 * Os alertas criticos daqui ("pedido pago fora do banco", "cancelamento sem
 * reflexo") apareciam so no painel: quem operava descobria olhando a tela.
 * O webhook ja resolvia isso enfileirando a notificacao (AI-B19/DT-06); aqui
 * o caminho passa a ser o mesmo, com a fila drenada pelo process-job-queue.
 *
 * Best-effort: falha na notificacao nunca derruba a acao que gerou o alerta.
 */
async function gravarAlertaComDespacho(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  alerta: {
    type: string;
    severity: string;
    title: string;
    message: string;
    order_id?: string | null;
    driver_id?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  const { data: alert, error } = await supabase
    .from('alerts')
    .insert(alerta)
    .select('id')
    .single();
  if (error) {
    logger.error(`[lalamove-api] alerts insert failed (${alerta.type}):`, error.message);
    return;
  }
  if (!alert) return;
  try {
    const fila = await enfileirarNotificacao(supabase, {
      alertId: (alert as { id: string }).id,
      type: alerta.type,
      severity: alerta.severity,
      title: alerta.title,
      message: alerta.message,
      driverId: alerta.driver_id ?? null,
      orderId: alerta.order_id ?? null,
      requestId: requestIdDaRequisicao ?? null,
    });
    if (!fila.enfileirado) {
      logger.error(`[lalamove-api] alerta ${alerta.type} nao despachado: ${fila.motivo}`);
    }
  } catch (e) {
    logger.error('[lalamove-api] despacho do alerta falhou:', e);
  }
}

const adminDb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/**
 * Persist Lalamove rate-limit headers for proactive observability.
 * Fire-and-forget: never throws, never blocks the caller.
 * Headers follow the IETF `ratelimits-*` family, com o endpoint no sufixo
 * (`ratelimits-limit-getcities`). A leitura fica em `_shared/lalamove-rate-limits.ts`
 * para que `lalamove-api` e `lalamove-gateway` gravem a mesma linha na tabela.
 */
function persistRateLimit(params: {
  method: string;
  endpoint: string;
  status: number;
  attempts: number;
  requestId: string;
  headers: Record<string, string>;
}): void {
  try {
    const snapshot = readLalamoveRateLimitsFromRecord(params.headers);
    const limitTotal = snapshot?.limitTotal ?? null;
    const limitRemaining = snapshot?.limitRemaining ?? null;

    // Fire-and-forget: do not await.
    adminDb.from('lalamove_rate_limits').insert({
      endpoint: params.endpoint,
      method: params.method,
      status: params.status,
      attempts: params.attempts,
      limit_total: limitTotal,
      limit_remaining: limitRemaining,
      limit_reset_at: snapshot?.limitResetAt ?? null,
      // Fracao 0-1, igual ao gateway: a mesma coluna nao pode ter duas escalas.
      usage_ratio: snapshot?.usageRatio ?? null,
      request_id: params.requestId,
      raw_headers: snapshot?.raw ?? params.headers,
    }).then(({ error }) => {
      if (error) logger.error('persistRateLimit insert failed:', error.message);
    });

    // Early warning: alert when quota is critically low.
    if (limitRemaining !== null && limitRemaining <= 10) {
      logger.error(`⚠️ Lalamove rate-limit CRITICAL: ${limitRemaining}/${limitTotal ?? '?'} on ${params.method} ${params.endpoint}`);
    }
  } catch (err) {
    logger.error('persistRateLimit unexpected error:', err instanceof Error ? err.message : err);
  }
}

/** Ultima leitura de cota do endpoint. Best-effort: falha -> pode chamar. */
async function esperarCota(
  method: string,
  endpoint: string,
  deadlineAt: number,
): Promise<void> {
  try {
    const { data, error } = await adminDb
      .from('lalamove_rate_limits')
      .select('limit_remaining, limit_reset_at')
      .eq('endpoint', endpoint)
      .not('limit_remaining', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return;
    const espera = calcularEsperaDeCota(data as CotaRegistrada);
    // Nao dorme alem do prazo: repetiria a espera que o deadline ja corta.
    if (espera <= 0 || Date.now() + espera > deadlineAt) return;
    logger.log(`Cota baixa em ${method} ${endpoint} (${(data as CotaRegistrada).limit_remaining} restantes): esperando ${espera}ms`);
    await sleep(espera);
  } catch (err) {
    logger.error('esperarCota falhou (segue a chamada):', err instanceof Error ? err.message : err);
  }
}

// ========== HMAC Authentication (Doc Section 1) ==========
// RAW_STRING = TIMESTAMP + \r\n + METHOD + \r\n + PATH + \r\n\r\n + BODY_JSON
// BODY_JSON = "" for GET/DELETE (but \r\n\r\n must be present)
async function getAuthHeaders(
  method: string,
  path: string,
  body?: object,
  requestId?: string,
): Promise<HeadersInit> {
  const timestamp = Date.now().toString();
  const bodyString = bodyForSignature(body);
  const signature = await generateSignature(
    LALAMOVE_API_SECRET!, method, path, timestamp, bodyString,
  );

  return {
    'Authorization': authorizationHeader(LALAMOVE_API_KEY!, timestamp, signature),
    'Content-Type': 'application/json',
    'Market': LALAMOVE_MARKET,
    // Stable Request-ID across retries acts as an idempotency key: Lalamove
    // deduplicates writes (POST /orders, POST /priority-fee, etc.) by this header.
    'Request-ID': requestId ?? crypto.randomUUID(),
  };
}

// ========== API Request Wrapper ==========
interface ApiResult {
  data?: unknown;
  error?: string;
  status: number;
  rateLimits?: Record<string, string>;
  attempts?: number;
  /** Cancelamento: pedido cancelado na Lalamove mas gravacao local falhou. */
  warning?: string;
  /** Etapa 28/item 808: credencial recusada — nao e indisponibilidade. */
  auth_failure?: boolean;
  db_sync?: boolean;
  /** O provedor respondeu 404: o pedido nao existe mais na conta Lalamove. */
  not_found?: boolean;
  /** Item 191: circuito aberto apos falhas seguidas — chamada nem saiu. */
  circuito_aberto?: boolean;
  /** Item 191: integracao desligada por feature flag — chamada nem saiu. */
  integracao_desativada?: boolean;
}

interface RequestOptions {
  /** Max attempts including the first call. Default 3. */
  maxAttempts?: number;
  /** Base delay in ms for exponential backoff. Default 500. */
  baseDelayMs?: number;
  /** Opt out of retries entirely (e.g. read-only paths where you prefer fast-fail). */
  noRetry?: boolean;
  /**
   * Item 804 - `x-request-id` recebido do front. Reaproveitado como `Request-ID`
   * da Lalamove para o mesmo codigo de rastreio ir da tela ate o provedor.
   */
  requestId?: string;
}

/**
 * Item 804 - UUID de correlacao aceito do front. Qualquer coisa fora do formato
 * UUID e descartada: o header vai para a Lalamove e nao pode levar texto livre
 * do cliente (vira injecao de log e quebra a comparacao com o gateway).
 */
function acceptRequestId(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v : undefined;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Deadline do upstream, no mesmo valor do lalamove-gateway. Sem ele, um host que
// aceita a conexao e nao responde (ou um 429 com Retry-After alto) prende a
// requisicao ate o limite da plataforma — com retry, multiplicado por 3.
const TIMEOUT_MS = 25_000;
// Prazo da chamada logica inteira (todas as tentativas e esperas). Com 3
// tentativas de 25s mais backoff, o pior caso passaria de 75s; aqui ele para.
const DEADLINE_MS = 45_000;
// Prazo do lote `fetch-orders-bulk`: 50 pedidos em serie com 200ms de pausa.
const BULK_DEADLINE_MS = 240_000;

/** Fetch com AbortController e clearTimeout, como em lalamove-gateway/index.ts. */
export async function fetchComTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Whether an HTTP status is worth retrying.
 * - 429: rate-limited — retry with backoff, respect any Retry-After.
 * - 502/503/504: transient upstream — retry.
 * - 500: sometimes transient at Lalamove; retry conservatively.
 * Other 4xx are client errors and must not be retried (would just burn quota).
 */
const isRetryableStatus = (status: number): boolean =>
  status === 429 || status === 500 || status === 502 || status === 503 || status === 504;

/**
 * Alerta de credencial recusada (Etapa 28). Antes so o `lalamove-gateway`
 * avisava, e os fluxos de pedido falam direto com esta edge — sem isto, chave
 * revogada aparecia como "Lalamove indisponivel" e ninguem era avisado.
 */
async function raiseAuthFailureAlert(context: {
  method: string;
  endpoint: string;
  detail: string;
  requestId: string;
  /** Item 195: diferenca de relogio medida no `Date` da resposta recusada. */
  clockSkew?: ClockSkew | null;
}): Promise<void> {
  const skew = context.clockSkew && context.clockSkew.acimaDoLimite ? context.clockSkew : null;
  try {
    const { data, error } = await adminDb.rpc('claim_alert_notification', {
      p_dedup_key: skew ? 'lalamove_clock_skew:lalamove-api' : 'lalamove_auth_failure:lalamove-api',
      p_alert_type: 'INTEGRATION_FAILURE',
      p_window_seconds: 900,
    });
    if (error) {
      logger.error('[lalamove-api] dedup do alerta de credencial falhou', error.message);
      return;
    }
    const shouldSend = Array.isArray(data) ? data[0]?.should_send : undefined;
    if (!shouldSend) return;

    await gravarAlertaComDespacho(adminDb, {
      type: 'INTEGRATION_FAILURE',
      severity: 'CRITICAL',
      title: skew
        ? 'Relógio fora de sincronia impede a autenticação Lalamove'
        : 'Falha de autenticação Lalamove (lalamove-api)',
      message: skew
        ? `A ação "${context.method} ${context.endpoint}" foi recusada (${context.detail}) e o diagnóstico aponta relógio errado. ${descreverClockSkew(skew)}`
        : `A ação "${context.method} ${context.endpoint}" falhou por autenticação: ${context.detail}. Renove LALAMOVE_API_KEY e LALAMOVE_API_SECRET.`,
      metadata: {
        subtype: skew ? 'LALAMOVE_CLOCK_SKEW' : 'LALAMOVE_AUTH_FAILURE',
        target: 'lalamove-api',
        action: `${context.method} ${context.endpoint}`,
        request_id: context.requestId,
        ...(skew ? { clock_skew_ms: skew.skewMs, clock_direction: skew.direcao } : {}),
      },
    });
  } catch (err) {
    logger.error('[lalamove-api] alerta de credencial falhou', err);
  }
}

/**
 * Item 804 - correlacao ponta a ponta. O handler do `serve` grava aqui o
 * `x-request-id` recebido do front antes de chamar as funcoes de dominio; assim
 * as assinaturas publicas (`createOrder`, `editOrder`...) nao mudam e todas as
 * chamadas feitas dentro de uma requisicao herdam o mesmo codigo de rastreio.
 * O valor e limpo no `finally` do handler; chamada sem contexto gera UUID novo.
 */
let requestIdDaRequisicao: string | undefined;

// Item 191: disjuntor e kill-switch da integracao Lalamove. 5 falhas seguidas
// de indisponibilidade abrem o circuito por 30s; a flag `integracao_lalamove_ativa`
// (feature_flags) desliga antes mesmo de tentar. Leitura da flag em cache de 30s.
const circuitoLalamove = new CircuitoIntegracao({ nome: "lalamove", limiteFalhas: 5, cooldownMs: 30_000 });
let cacheFlagLalamove: { valor: boolean; expiraEm: number } | null = null;

async function lalamoveAtiva(): Promise<boolean> {
  const agora = Date.now();
  if (cacheFlagLalamove && agora < cacheFlagLalamove.expiraEm) return cacheFlagLalamove.valor;
  const valor = await integracaoAtiva(adminDb as unknown as LeitorFlag, FLAGS_INTEGRACAO.lalamove);
  cacheFlagLalamove = { valor, expiraEm: agora + 30_000 };
  return valor;
}

async function lalamoveRequest(
  method: string,
  endpoint: string,
  body?: object,
  options: RequestOptions = {},
): Promise<ApiResult> {
  const path = `/v3${endpoint}`;
  // Strip /v3 from base URL if present to avoid duplication
  const baseUrl = LALAMOVE_BASE_URL.replace(/\/v3\/?$/, '');
  const url = `${baseUrl}${path}`;

  if (!(await lalamoveAtiva())) {
    logger.error(`[lalamove-api] integracao desligada pela feature flag ${FLAGS_INTEGRACAO.lalamove}: ${method} ${endpoint} bloqueada`);
    return {
      error: 'Lalamove desativada temporariamente pela operacao, tente novamente mais tarde',
      status: 503,
      attempts: 0,
      integracao_desativada: true,
    };
  }

  const decisaoCircuito = circuitoLalamove.decisao();
  if (!decisaoCircuito.permitido) {
    const esperaSegundos = Math.ceil(decisaoCircuito.esperaMs / 1000);
    logger.error(`[lalamove-api] circuito aberto para ${method} ${endpoint}: reabre em ${esperaSegundos}s`);
    return {
      error: `Lalamove temporariamente indisponivel (circuito aberto), tente em ${esperaSegundos}s`,
      status: 503,
      attempts: 0,
      circuito_aberto: true,
    };
  }

  const startedAt = Date.now();
  const maxAttempts = options.noRetry ? 1 : Math.max(1, options.maxAttempts ?? 3);
  const baseDelay = Math.max(100, options.baseDelayMs ?? 500);

  // One stable Request-ID for all attempts of this logical call -> idempotency.
  // Item 804: quando o front manda `x-request-id`, ele vence - o mesmo codigo
  // de rastreio identifica a tela e a chamada na Lalamove.
  const requestId = options.requestId ?? requestIdDaRequisicao ?? crypto.randomUUID();

  // Rotulo publico para resposta da Lalamove fora do formato documentado. O texto
// cru fica so no log; o cliente nao precisa ver HTML de WAF nem detalhe interno.
function errorLabelForStatus(status: number): string {
  if (status === 429) return 'Lalamove: limite de requisicoes atingido, tente em instantes';
  if (status >= 500) return 'Lalamove indisponivel no momento, tente novamente';
  if (status >= 400) return `Lalamove recusou a requisicao (HTTP ${status})`;
  return 'Falha inesperada na Lalamove';
}

let lastError = '';
  let lastStatus = 0;
  let lastRateLimits: Record<string, string> = {};
  const deadlineAt = Date.now() + DEADLINE_MS;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const restante = deadlineAt - Date.now();
    if (restante <= 0) {
      lastError = `Lalamove API: deadline de ${DEADLINE_MS}ms esgotado apos ${attempt - 1} tentativa(s)`;
      logger.error(lastError);
      break;
    }
    // Re-sign each attempt: timestamp must be fresh (Lalamove rejects stale HMAC).
    const headers = await getAuthHeaders(method, path, body, requestId);
    logger.log(`Lalamove API: ${method} ${url} (attempt ${attempt}/${maxAttempts}) rid=${requestId}`);

    // Item 805/809: cota do endpoint no fim -> espera o reset em vez de levar 429.
    if (attempt === 1) await esperarCota(method, endpoint, deadlineAt);

    try {
      const response = await fetchComTimeout(
        url,
        { method, headers, body: body ? JSON.stringify(body) : undefined },
        Math.min(TIMEOUT_MS, restante),
      );

      // Extract rate limit headers
      const rateLimits: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        if (key.startsWith('ratelimits-')) rateLimits[key] = value;
      });
      lastRateLimits = rateLimits;

      // DELETE returns 204 No Content with empty body
      if (response.status === 204) {
        circuitoLalamove.registrarSucesso();
        persistRateLimit({ method, endpoint, status: 204, attempts: attempt, requestId, headers: rateLimits });
        recordEndpointTelemetry(endpoint, startedAt, 204);
        return { data: { success: true }, status: 204, rateLimits, attempts: attempt };
      }

      const responseText = await response.text();
      logger.log(`Response status: ${response.status}`);
      if (response.status >= 400) {
        logger.log(`Error response body: ${responseText.substring(0, 500)}`);
      }

      if (!response.ok) {
        let errorDetail = responseText;
        try {
          const errorJson = JSON.parse(responseText);
          if (errorJson.errors?.length) {
            errorDetail = errorJson.errors.map((e: { id: string; message: string; detail?: string }) =>
              `${e.id}: ${e.message}${e.detail ? ` (${e.detail})` : ''}`
            ).join('; ');
          } else {
            // Corpo fora do formato documentado (pagina de WAF, HTML, texto livre):
            // o detalhe fica no log (:217) e o cliente recebe um rotulo por status.
            errorDetail = errorLabelForStatus(response.status);
          }
        } catch {
          errorDetail = errorLabelForStatus(response.status);
        }

        lastError = errorDetail;
        lastStatus = response.status;
        // 404 e definitivo: o pedido nao existe na conta do provedor. Os chamadores
        // precisam distinguir isso de queda de rede ou limite de uso, senao um
        // pedido que sumiu do outro lado fica "ativo" aqui para sempre.
        if (response.status === 404) {
          circuitoLalamove.registrarSucesso();
          persistRateLimit({ method, endpoint, status: 404, attempts: attempt, requestId, headers: rateLimits });
          recordEndpointTelemetry(endpoint, startedAt, 404, errorDetail);
          return { error: errorDetail, status: 404, rateLimits, attempts: attempt, not_found: true };
        }

        // Etapa 28/item 808: credencial recusada nao e indisponibilidade —
        // repetir nao conserta chave revogada, so queima cota e esconde a acao
        // necessaria. Para aqui, avisa e devolve o rotulo de credencial.
        if (isAuthFailureStatus(response.status, responseText)) {
          const detalhe = `HTTP ${response.status}: ${errorDetail}`.slice(0, 500);
          logger.error(`[lalamove-api] credencial recusada em ${method} ${endpoint}: ${detalhe}`);
          // Item 195: relogio errado tambem recusa o HMAC. Medir antes de alertar
          // evita mandar trocar a chave quando a causa e sincronismo.
          const clockSkew = medirClockSkew(response.headers.get('date'), Date.now());
          if (clockSkew?.acimaDoLimite) {
            logger.error(`[lalamove-api] clock skew de ${clockSkew.skewMs}ms (${clockSkew.direcao}) em ${method} ${endpoint}`);
          }
          await raiseAuthFailureAlert({
            method,
            endpoint,
            detail: detalhe,
            requestId,
            clockSkew,
          });
          persistRateLimit({
            method,
            endpoint,
            status: response.status,
            attempts: attempt,
            requestId,
            headers: rateLimits,
          });
          return {
            error: AUTH_FAILURE_LABEL,
            status: response.status,
            rateLimits,
            attempts: attempt,
            auth_failure: true,
          };
        }

        // Retry only on transient statuses and if attempts remain.
        if (isRetryableStatus(response.status) && attempt < maxAttempts) {
          // Prefer Retry-After when present, else exponential + jitter.
          const retryAfter = Number(response.headers.get('retry-after'));
          const backoff = Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : baseDelay * 2 ** (attempt - 1) + Math.floor(Math.random() * 250);
          // Espera maior que o prazo restante nao tem como caber: devolve o erro.
          if (Date.now() + backoff >= deadlineAt) {
            logger.error(`Desistindo apos ${backoff}ms de espera: deadline de ${DEADLINE_MS}ms nao cabe`);
            circuitoLalamove.registrarFalha(response.status);
            persistRateLimit({ method, endpoint, status: response.status, attempts: attempt, requestId, headers: rateLimits });
            recordEndpointTelemetry(endpoint, startedAt, response.status, errorDetail);
            return { error: errorDetail, status: response.status, rateLimits, attempts: attempt };
          }
          logger.log(`Retrying after ${backoff}ms (status ${response.status})`);
          await sleep(backoff);
          continue;
        }

        if (statusDeQueda(response.status)) circuitoLalamove.registrarFalha(response.status);
        persistRateLimit({ method, endpoint, status: response.status, attempts: attempt, requestId, headers: rateLimits });
        recordEndpointTelemetry(endpoint, startedAt, response.status, errorDetail);
        return { error: errorDetail, status: response.status, rateLimits, attempts: attempt };
      }

      const data = responseText ? JSON.parse(responseText) : {};
      circuitoLalamove.registrarSucesso();
      persistRateLimit({ method, endpoint, status: response.status, attempts: attempt, requestId, headers: rateLimits });
      recordEndpointTelemetry(endpoint, startedAt, response.status);
      return { data, status: response.status, rateLimits, attempts: attempt };
    } catch (error) {
      // Network-level failure — always retryable if attempts remain.
      const estourouPrazo = Date.now() >= deadlineAt;
      lastError = estourouPrazo
        ? `Lalamove API: deadline de ${DEADLINE_MS}ms esgotado (ultima falha: ${
          error instanceof Error ? error.message : 'Unknown error'
        })`
        : error instanceof Error ? error.message : 'Unknown error';
      lastStatus = 0;
      logger.error(`Lalamove API request failed (attempt ${attempt}):`, error);
      // Deadline global estourado: nova tentativa so repetiria a espera.
      if (!estourouPrazo && attempt < maxAttempts) {
        const backoff = baseDelay * 2 ** (attempt - 1) + Math.floor(Math.random() * 250);
        await sleep(backoff);
        continue;
      }
      circuitoLalamove.registrarFalha(0);
    }
  }

  // Item 803: rede/deadline esgotados tambem precisam aparecer no painel.
  recordEndpointTelemetry(endpoint, startedAt, lastStatus || 500, lastError || 'Unknown error');
  return {
    error: lastError || 'Unknown error',
    status: lastStatus || 500,
    rateLimits: lastRateLimits,
    attempts: maxAttempts,
  };
}

// ========== Cities & Services (Doc Section 2) ==========
// GET /v3/cities — field is "services" NOT "serviceTypes"
async function getCities() {
  return lalamoveRequest('GET', '/cities');
}

// ========== Conta (gateway `user`/`vehicles`/`service_areas`) ==========
// Antes essas tres rotas iam para a lalamove-uapi como `user-info`/`city-info`,
// duas acoes removidas no #1414 (o servidor nao escreve mais pela UAPI). A v3
// tem o mesmo dado: /v3/customers e /v3/cities/{id}/vehicles.
async function getUserInfo() {
  return lalamoveRequest('GET', '/customers');
}

async function getCityInfo() {
  return lalamoveRequest('GET', `/cities/${CITY_ID}/vehicles`);
}

// ========== Quotations (Doc Section 3) ==========
// POST /v3/quotations
interface QuotationRequest {
  serviceType: string; // LALAGO, LALAPRO, CAR, HATCHBACK, UV_FIORINO, VAN, TRUCK330, etc.
  language?: string;
  scheduleAt?: string;
  isRouteOptimized?: boolean;
  specialRequests?: string[];
  stops: Array<{
    coordinates: { lat: string; lng: string };
    address: string;
  }>;
  item?: {
    quantity: string;
    weight: string;
    categories?: string[];
    handlingInstructions?: string[];
  };
}

/**
 * Chama a edge lalamove-uapi (action price-calculate) com a service_role.
 * Devolve null quando a edge nao responde, para a comparacao ser best-effort.
 */
async function cotarNaUapi(
  req: Request,
  args: {
    from?: { lat?: number; lng?: number };
    to?: { lat?: number; lng?: number };
    service_id?: string;
    send_time?: string;
  },
): Promise<{ ret?: number; data?: unknown; msg?: string } | null> {
  const base = Deno.env.get('SUPABASE_URL');
  const chave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!base || !chave) return null;
  try {
    const resposta = await fetch(base.replace(/\/$/, '') + '/functions/v1/lalamove-uapi', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + chave,
        apikey: chave,
        ...(req.headers.get('x-contract-version')
          ? { 'x-contract-version': req.headers.get('x-contract-version') as string }
          : {}),
      },
      body: JSON.stringify({ action: 'price-calculate', ...args }),
      signal: AbortSignal.timeout(TIMEOUT_CURTO_MS * 3),
    });
    if (!resposta.ok) return { ret: resposta.status, msg: 'lalamove-uapi respondeu ' + resposta.status };
    return await resposta.json();
  } catch (err) {
    logger.warn('[comparar-cotacao] uapi falhou: ' + String((err as Error)?.message ?? err));
    return null;
  }
}

async function createQuotation(request: QuotationRequest) {
  const { clean, dropped, incompatible } = sanitizeSpecialRequests(
    request.serviceType,
    request.specialRequests,
  );
  // Item 252: extra que existe no catalogo mas nao vale para este veiculo e
  // recusado com 400. Antes era descartado em silencio e a cotacao saia sem o
  // extra (o operador pedia ajudante e o preco vinha sem ajudante).
  if (incompatible.length > 0) {
    return {
      status: 400,
      error: `Pedido especial não disponível para o veículo ${request.serviceType}: ${incompatible.join(', ')}. Remova o extra ou escolha um veículo compatível.`,
    };
  }
  if (dropped.length > 0) {
    console.warn(
      `[lalamove-api] Dropping unknown specialRequests for ${request.serviceType}:`,
      dropped
    );
  }
  // Item 123: a montagem do corpo mora em corpoRequisicao.ts (testado).
  const body = montarCorpoDeCotacao(request, clean);
  return lalamoveRequest('POST', '/quotations', body);
}

/**
 * Item 557 (AI-2.2): grava a cotacao que a Lalamove acabou de devolver.
 *
 * Best-effort de proposito: falha ao gravar nao pode impedir o operador de
 * cotar. A Lalamove manda `expiresAt`; quando ele falta, vale o TTL padrao de
 * 5 min que ja e usado na revalidacao (`QUOTATION_TTL_MS`).
 */
async function persistirCotacao(
  req: Request,
  request: QuotationRequest,
  result: { data?: unknown; error?: unknown },
): Promise<void> {
  if (result.error || !result.data) return;
  try {
    let createdBy: string | null = null;
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');
    if (token) {
      const { data: userData } = await adminDb.auth.getUser(token);
      createdBy = userData.user?.id ?? null;
    }

    const linha = descreverCotacao(result.data, request, createdBy);
    if (!linha) return;

    const { error } = await adminDb.from('lalamove_quotations').upsert(
      { ...linha, request_payload: request as unknown as Record<string, unknown> },
      { onConflict: 'quotation_id' },
    );
    if (error) console.warn('[lalamove-api] Falha ao persistir cotacao (item 557):', error);
  } catch (error) {
    console.warn('[lalamove-api] Falha ao persistir cotacao (item 557):', error);
  }
}

// GET /v3/quotations/{quotationId}
async function getQuotation(quotationId: string) {
  return lalamoveRequest('GET', `/quotations/${quotationId}`);
}

/**
 * Item 99 (AI-2.3): a Lalamove recusa pedido com cotacao vencida, mas o operador
 * pode ficar minutos preenchendo remetente/destinatario depois de cotar. A tela
 * revalida, porem a edge era o unico caminho sem guarda — e a tela pode estar
 * aberta desde ontem. Aqui a cotacao e relida antes de criar o pedido.
 */
const QUOTATION_REVALIDATE_AFTER_MS = 4 * 60 * 1000;
/**
 * Item 99: o limite de idade da cotacao e do servidor. Antes vinha do corpo da
 * requisicao, entao o cliente podia inflar o valor e mandar cotacao velha como
 * se fosse nova. Env menor encurta o limite; env maior nunca passa do padrao.
 */
function limiteDeIdadeDaCotacao(): number {
  const n = Number(Deno.env.get('QUOTATION_REVALIDATE_AFTER_MS'));
  return Number.isFinite(n) && n > 0 ? Math.min(n, QUOTATION_REVALIDATE_AFTER_MS) : QUOTATION_REVALIDATE_AFTER_MS;
}
/**
 * Validade default de uma cotacao Lalamove (5 min). A API nao informa quando a
 * cotacao nasceu, so quando expira; a idade sai de `expiresAt - validade`.
 */

function quotationAgeMs(expiresAt: unknown, now = Date.now()): number | null {
  if (typeof expiresAt !== 'string' || expiresAt.length === 0) return null;
  const target = Date.parse(expiresAt);
  if (Number.isNaN(target)) return null;
  const issuedAt = target - QUOTATION_TTL_MS;
  // Relogio do cliente/servidor divergente nao pode virar "idade desconhecida".
  return Math.max(0, now - issuedAt);
}

function quotationExpired(expiresAt: unknown, now = Date.now()): boolean {
  if (typeof expiresAt !== 'string' || expiresAt.length === 0) return false;
  const target = Date.parse(expiresAt);
  if (Number.isNaN(target)) return false;
  return target <= now;
}

interface OrderStop {
  coordinates?: { lat: string | number; lng: string | number };
  address?: string;
}

/** Repete a cotacao original com o que o pedido guardou, para o operador nao recotar na mao. */
async function requeriedQuotation(previous: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  const itemAnterior = previous.item as QuotationRequest['item'] | undefined;
  const stops = Array.isArray(previous.stops) ? (previous.stops as OrderStop[]) : [];
  if (stops.length < 2) return null;
  // A Lalamove responde 422 ERR_OUT_OF_SERVICE_AREA para coordenada 0,0
  // (verificado em producao 21/11/2026) — sem coordenada real, nao recotiza.
  // Item 99: todos os stops, nao so os dois primeiros — rota multi-parada perdia
  // as paradas extras na recotacao.
  const validas = stops.every((s) => {
    const lat = Number(s.coordinates?.lat);
    const lng = Number(s.coordinates?.lng);
    return Number.isFinite(lat) && lat !== 0 && Number.isFinite(lng) && lng !== 0;
  });
  if (!validas) return null;
  const serviceType = (previous.serviceType ?? previous.service_type) as string | undefined;
  if (!serviceType) return null;
  const result = await createQuotation({
    serviceType,
    language: typeof previous.language === 'string' ? previous.language : 'pt_BR',
    ...(typeof previous.scheduleAt === 'string' && { scheduleAt: previous.scheduleAt }),
    specialRequests: Array.isArray(previous.specialRequests) ? (previous.specialRequests as string[]) : undefined,
    stops: stops.map((s) => ({
      address: s.address ?? '',
      coordinates: {
        lat: String(s.coordinates?.lat ?? ''),
        lng: String(s.coordinates?.lng ?? ''),
      },
    })),
    ...(itemAnterior && typeof itemAnterior === 'object' && { item: itemAnterior }),
  });
  if (result.error || !result.data) return null;
  const data = (result.data as Record<string, unknown>).data as Record<string, unknown> | undefined;
  return data ?? null;
}

// ========== Orders (Doc Section 4) ==========
// POST /v3/orders
interface OrderRequest {
  quotationId: string;
  isPODEnabled?: boolean;
  sender: {
    stopId: string;
    name: string;
    phone: string; // Format: +5511955550001
  };
  recipients: Array<{
    stopId: string;
    name: string;
    phone: string;
    remarks?: string;
  }>;
  metadata?: Record<string, string>;
}

// Regex E.164: `+` seguido de 8–15 dígitos (RFC E.164 / requisitos Lalamove v3).
const E164_REGEX = /^\+[1-9]\d{7,14}$/;

function assertE164(phone: unknown, label: string): string {
  if (typeof phone !== 'string' || !E164_REGEX.test(phone)) {
    throw new Error(`Telefone inválido em ${label}: esperado formato E.164 (+5511...)`);
  }
  return phone;
}

async function createOrder(request: OrderRequest) {
  // Guarda server-side: mesmo com validação de UI, nunca confie no cliente.
  assertE164(request.sender?.phone, 'sender');
  request.recipients?.forEach((r, i) => assertE164(r?.phone, `recipients[${i}]`));

  // Item 123: a montagem do corpo mora em corpoRequisicao.ts (testado).
  const body = montarCorpoDePedido(request);
  return lalamoveRequest('POST', '/orders', body);
}

// GET /v3/orders/{orderId}
async function getOrder(orderId: string) {
  return lalamoveRequest('GET', `/orders/${orderId}`);
}

// DELETE /v3/orders/{orderId} — returns 204 No Content
async function cancelOrder(orderId: string) {
  return lalamoveRequest('DELETE', `/orders/${orderId}`);
}

// PATCH /v3/orders/{orderId} — edit order (only when not ASSIGNING_DRIVER)
async function editOrder(orderId: string, updates: object) {
  return lalamoveRequest('PATCH', `/orders/${orderId}`, { data: updates });
}

// ========== Priority Fee (Doc Section 5) ==========
// POST /v3/orders/{orderId}/priority-fee — can only increase, never decrease
async function addPriorityFee(orderId: string, amount: string) {
  return lalamoveRequest('POST', `/orders/${orderId}/priority-fee`, {
    data: { priorityFee: amount }
  });
}

// ========== Driver (Doc Section 6) ==========
// GET /v3/orders/{orderId}/drivers/{driverId}
// IMPORTANT: Only call when driverId !== "" (never null in BR API)
async function getDriver(orderId: string, driverId: string) {
  return lalamoveRequest('GET', `/orders/${orderId}/drivers/${driverId}`);
}

// DELETE /v3/orders/{orderId}/drivers/{driverId} — Change driver (Doc Section 6)
// Valid reasons per Lalamove v3 spec
export const CHANGE_DRIVER_REASONS = [
  'DRIVER_UNRESPONSIVE',
  'DRIVER_LATE',
  'DRIVER_ASKED_CHANGE',
  'DRIVER_RUDE',
  'DRIVER_ASKED_FOR_MORE_MONEY',
] as const;
type ChangeDriverReason = typeof CHANGE_DRIVER_REASONS[number];

async function changeDriver(orderId: string, driverId: string, reason: ChangeDriverReason) {
  return lalamoveRequest('DELETE', `/orders/${orderId}/drivers/${driverId}`, {
    data: { reason },
  });
}

// ========== Webhook (Doc Section 7) ==========
// PATCH /v3/webhook — set webhook URL
async function setWebhookUrl(url: string) {
  return lalamoveRequest('PATCH', '/webhook', { data: { url } });
}

/**
 * Item 253: a Lalamove nao tem GET /webhook (405). Sem gravar aqui, o painel
 * mostrava um registro feito a mao e nunca a URL que esta edge acabou de
 * registrar. Best-effort: falha ao gravar nao muda o sucesso do PATCH.
 */
async function registrarWebhookConfig(
  req: Request,
  url: string,
  result: { data?: unknown; error?: unknown },
): Promise<void> {
  if (result.error) return;
  try {
    let registeredBy: string | null = null;
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');
    if (token) {
      const { data: userData } = await adminDb.auth.getUser(token);
      registeredBy = userData.user?.id ?? null;
    }
    const environment = Deno.env.get('LALAMOVE_ENVIRONMENT') === 'sandbox' ? 'sandbox' : 'production';
    const { error: deactivateError } = await adminDb
      .from('lalamove_webhook_config')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('environment', environment)
      .eq('is_active', true);
    if (deactivateError) console.warn('[lalamove-api] Falha ao desativar webhook config anterior:', deactivateError);
    const { error } = await adminDb.from('lalamove_webhook_config').insert({
      environment,
      url,
      is_active: true,
      registered_at: new Date().toISOString(),
      registered_by: registeredBy,
    });
    if (error) console.warn('[lalamove-api] Falha ao registrar webhook config (item 253):', error);
  } catch (error) {
    console.warn('[lalamove-api] Falha ao registrar webhook config (item 253):', error);
  }
}

// ========== Database Sync ==========
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function syncOrderToDatabase(
  supabase: any,
  lalamoveOrder: Record<string, unknown>
): Promise<{ order: Record<string, unknown>; paradas: ParadasResultado } | null> {
  const orderData = lalamoveOrder.data as Record<string, unknown>;
  
  const priceBreakdown = orderData.priceBreakdown as Record<string, string> | undefined;
  const distance = orderData.distance as Record<string, string> | undefined;
  
  // Etapa 074: o status cru da Lalamove ('CANCELED', 'DELIVERING', ...) nao existe no
  // enum `order_status` e o UPDATE morria em 22P02, prendendo o pedido em "ativo"
  // para sempre. Traduz pela fonte unica; valor desconhecido nao altera o status.
  const mappedStatus = mapLalamoveStatus(orderData.status);
  const order: Record<string, unknown> = {
    lalamove_id: orderData.orderId as string,
    ...(mappedStatus ? { status: mappedStatus } : {}),
    total_cost: priceBreakdown ? parseFloat(priceBreakdown.total) : 0,
    currency: priceBreakdown?.currency || 'BRL',
    share_link: orderData.shareLink as string || null,
    distance_meters: distance ? parseInt(distance.value) : null,
    updated_at: new Date().toISOString(),
  };

  // Item 840: getDriver e a UNICA chamada da API que traz `location` do motorista
  // (coordenada, heading e speed). Ate aqui ela era descartada e o mapa ao vivo,
  // o ETA e os alertas de motorista parado dependiam de um evento
  // DRIVER_LOCATION_UPDATED que a v3 nao emite - nunca chegava posicao real.
  let posicao: ReturnType<typeof lerPosicao> | null = null;

  // ERRATA: driverId is always string, "" when no driver, never null
  const driverIdStr = orderData.driverId as string;
  if (driverIdStr && driverIdStr !== "") {
    // Fetch driver details from Lalamove
    const driverResult = await getDriver(orderData.orderId as string, driverIdStr);
    if (driverResult.data && !driverResult.error) {
      const driverData = (driverResult.data as Record<string, unknown>).data as Record<string, unknown>;
      
      // Upsert driver
      // Etapa 7 do plano de mensageria: a UAPI manda telefone cru. Gravar assim
      // deixaria `drivers.phone` fora de E.164 e o motor de mensageria nao
      // conseguiria enviar. `phone` so entra no upsert quando normaliza: sem
      // ele o update nao toca a coluna e o numero bom que o webhook ja gravou
      // nao e apagado.
      const normalizedDriverPhone = normalizePhone(driverData?.phone);
      const driverUpsert: Record<string, unknown> = {
        lalamove_id: driverIdStr,
        name: driverData?.name as string || `Driver ${driverIdStr}`,
        vehicle_plate: driverData?.plateNumber as string || null,
      };
      if (normalizedDriverPhone) driverUpsert.phone = normalizedDriverPhone;
      const { error: driverError } = await supabase.from('drivers').upsert(driverUpsert, { onConflict: 'lalamove_id' });
      if (driverError) logger.error('[Sync] Motorista nao gravado:', driverError.message);

      const { data: driverRecord } = await supabase
        .from('drivers')
        .select('id')
        .eq('lalamove_id', driverIdStr)
        .single();

      posicao = lerPosicao(driverData?.location);

      if (driverRecord) {
        order.driver_id = driverRecord.id;
        // Etapa 7: `lalamove_orders.driver_phone` so era preenchido pelo webhook
        // DRIVER_ASSIGNED; pedido que nasce/atualiza pela UAPI ficava com a
        // coluna nula e as telas e a mensageria liam vazio.
        if (normalizedDriverPhone) order.driver_phone = normalizedDriverPhone;
      }
    }
  }

  // Item F-12: o sync de reconciliacao (cron `lalamove-sync-active`, a cada 10
  // min) fazia UPDATE cru. Quando o webhook se perdia, o pedido fechava por
  // aqui e ficava sem `actual_delivery` e sem contar para o motorista — tempo
  // medio e pontualidade saiam distorcidos por pedido, sem erro nenhum.
  //
  // Agora o sync reaproveita a mesma decisao do webhook: le o status atual,
  // consulta `decideTransition` e, quando a transicao e real para COMPLETED,
  // grava a hora da entrega e sobe os contadores. As guardas evitam o defeito
  // inverso: `TERMINAL` impede que o sync reabra pedido ja fechado, e
  // `oldStatus !== 'COMPLETED'` impede contar a mesma entrega duas vezes
  // (webhook e sync chegam ao mesmo pedido).
  let oldStatus: string | null = null;
  if (mappedStatus) {
    const { data: atual } = await supabase
      .from('lalamove_orders')
      .select('status')
      .eq('lalamove_id', orderData.orderId as string)
      .maybeSingle();
    oldStatus = (atual?.status as string | null) ?? null;

    const decisao = decideTransition(oldStatus, mappedStatus);
    if (!decisao.apply) {
      // Nao aplica o status, mas as demais colunas (custo, link, motorista)
      // continuam valendo: so o status fica como esta.
      delete order.status;
      logger.log(`[Sync] Transicao ignorada (${decisao.reason}): ${oldStatus} -> ${mappedStatus}`);
    } else if (mappedStatus === 'COMPLETED' && oldStatus !== 'COMPLETED') {
      order.actual_delivery = new Date().toISOString();
    }
  }

  // Update order
  const { data: updatedOrder, error } = await supabase
    .from('lalamove_orders')
    .update(order)
    .eq('lalamove_id', orderData.orderId as string)
    .select()
    .single();

  if (error) {
    logger.error('Error updating order:', error);
    return null;
  }

  // `actual_delivery` so foi gravado quando a transicao para COMPLETED era
  // real; o contador do motorista segue a mesma condicao do webhook.
  if (mappedStatus === 'COMPLETED' && oldStatus !== 'COMPLETED' && updatedOrder?.driver_id) {
    const { data: driver } = await supabase
      .from('drivers')
      .select('completed_deliveries, total_deliveries')
      .eq('id', updatedOrder.driver_id)
      .maybeSingle();
    if (driver) {
      // So registra: o status ja foi gravado, o proximo sync nao reconta a entrega.
      const { error: countError } = await supabase.from('drivers').update({
        completed_deliveries: ((driver.completed_deliveries as number) || 0) + 1,
        total_deliveries: ((driver.total_deliveries as number) || 0) + 1,
        last_active_at: new Date().toISOString(),
      }).eq('id', updatedOrder.driver_id);
      if (countError) logger.error('[Sync] Contador de entregas nao gravado:', countError.message);
    }
  }

  // Insert status history
  const { error: historyError } = await supabase.from('lalamove_status_history').insert({
    order_id: updatedOrder.id,
    status: mappedStatus ?? (orderData.status as string),
    metadata: { source: 'api_sync' },
  });
  if (historyError) logger.error('[Sync] Historico nao gravado:', historyError.message);

  // GET /v3/orders/{id} devolve stops[].coordinates: pedidos antigos (criados antes
  // desta correção) ganham a coordenada no primeiro sync, sem depender de nova cotação.
  const paradas = await persistOrderCoordinates(
    supabase,
    updatedOrder.id as string,
    orderData.stops as Array<Record<string, unknown>> | undefined,
  );

  // Item 179: o comprovante tambem vem no GET do pedido (stops[].POD.status e
  // delivery_code); gravar aqui cobre o caso em que o webhook POD se perdeu.
  const comprovantes = await persistStopProofs(
    supabase,
    updatedOrder.id as string,
    orderData.stops as Array<Record<string, unknown>> | undefined,
  );
  if (!comprovantes.ok) {
    logger.error(`[Sync] Comprovantes nao gravados: ${comprovantes.erro}: ${comprovantes.mensagem}`);
  }

  // A posicao so pode ser gravada depois que o pedido existe: active_tracking
  // precisa do order_id em UUID.
  if (posicao && updatedOrder?.id) {
    await upsertDriverPosition(supabase, {
      orderUuid: updatedOrder.id as string,
      lalamoveOrderId: orderData.orderId as string,
      driverId: (updatedOrder.driver_id as string | null) ?? null,
      latitude: posicao.latitude,
      longitude: posicao.longitude,
      heading: posicao.heading,
      speed: posicao.speed,
      source: 'get-driver',
    });
  }

  return { order: updatedOrder, paradas };
}

// Resultado da gravação das paradas (coordinates.ts) e da sincronização do pedido.
/** `location` da UAPI: coordenada chega como string e pode vir ausente. */
function lerPosicao(location: unknown): {
  latitude: number | null; longitude: number | null; heading: number | null; speed: number | null;
} {
  const loc = (location ?? {}) as Record<string, unknown>;
  const num = (v: unknown): number | null => {
    const n = Number.parseFloat(String(v));
    return Number.isFinite(n) ? n : null;
  };
  const latitude = num(loc.lat);
  const longitude = num(loc.lng);
  // 0,0 e o placeholder que a Lalamove manda quando nao sabe onde esta o motorista.
  const valido = latitude !== null && longitude !== null && !(latitude === 0 && longitude === 0);
  return {
    latitude: valido ? latitude : null,
    longitude: valido ? longitude : null,
    heading: num(loc.heading),
    speed: num(loc.speed),
  };
}

type ParadasResultado =
  | { ok: true; paradas: number; posicao?: 'gravada' | null }
  | { ok: false; erro: string; mensagem: string };

// Upsert order to database (for importing orders not yet in DB)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function upsertOrderToDatabase(
  supabase: any,
  lalamoveOrder: Record<string, unknown>
): Promise<{ order: Record<string, unknown>; paradas: ParadasResultado } | null> {
  const orderData = lalamoveOrder.data as Record<string, unknown>;
  const priceBreakdown = orderData.priceBreakdown as Record<string, string> | undefined;
  const distance = orderData.distance as Record<string, string> | undefined;
  const stops = orderData.stops as Array<Record<string, unknown>> | undefined;

  const mappedStatus = await statusDaImportacao(
    supabase,
    logger,
    orderData.orderId as string,
    orderData.status,
  );

  const order: Record<string, unknown> = {
    lalamove_id: orderData.orderId as string,
    quotation_id: orderData.quotationId as string || null,
    ...(mappedStatus ? { status: mappedStatus } : {}),
    total_cost: priceBreakdown ? parseFloat(priceBreakdown.total) : 0,
    currency: priceBreakdown?.currency || 'BRL',
    share_link: orderData.shareLink as string || null,
    distance_meters: distance ? parseInt(distance.value) : null,
    pickup_address: stops?.[0]?.address as string || 'N/A',
    delivery_address: stops?.[1]?.address as string || 'N/A',
    customer_name: stops?.[1]?.name as string || stops?.[0]?.name as string || 'N/A',
    customer_phone: stops?.[1]?.phone as string || stops?.[0]?.phone as string || null,
    updated_at: new Date().toISOString(),
  };

  // Handle driver
  const driverIdStr = orderData.driverId as string;
  if (driverIdStr && driverIdStr !== "") {
    const driverResult = await getDriver(orderData.orderId as string, driverIdStr);
    if (driverResult.data && !driverResult.error) {
      const driverData = (driverResult.data as Record<string, unknown>).data as Record<string, unknown>;
      // Etapa 7 do plano de mensageria: a UAPI manda telefone cru. Gravar assim
      // deixaria `drivers.phone` fora de E.164 e o motor de mensageria nao
      // conseguiria enviar. `phone` so entra no upsert quando normaliza: sem
      // ele o update nao toca a coluna e o numero bom que o webhook ja gravou
      // nao e apagado.
      const normalizedDriverPhone = normalizePhone(driverData?.phone);
      const driverUpsert: Record<string, unknown> = {
        lalamove_id: driverIdStr,
        name: driverData?.name as string || `Driver ${driverIdStr}`,
        vehicle_plate: driverData?.plateNumber as string || null,
      };
      if (normalizedDriverPhone) driverUpsert.phone = normalizedDriverPhone;
      const { error: driverError } = await supabase.from('drivers').upsert(driverUpsert, { onConflict: 'lalamove_id' });
      if (driverError) logger.error('[Sync] Motorista nao gravado:', driverError.message);

      const { data: driverRecord } = await supabase
        .from('drivers')
        .select('id')
        .eq('lalamove_id', driverIdStr)
        .single();

      if (driverRecord) {
        order.driver_id = driverRecord.id;
        // Etapa 7: `lalamove_orders.driver_phone` so era preenchido pelo webhook
        // DRIVER_ASSIGNED; pedido que nasce/atualiza pela UAPI ficava com a
        // coluna nula e as telas e a mensageria liam vazio.
        if (normalizedDriverPhone) order.driver_phone = normalizedDriverPhone;
      }
    }
  }

  // Upsert by lalamove_id
  const { data: upsertedOrder, error } = await supabase
    .from('lalamove_orders')
    .upsert(order, { onConflict: 'lalamove_id' })
    .select()
    .single();

  if (error) {
    logger.error('Error upserting order:', error);
    return null;
  }

  if (!upsertedOrder?.id) return null;

  const paradas = await persistOrderCoordinates(supabase, upsertedOrder.id as string, stops);

  // Item 179: pedido importado (fetch-order/bulk) tambem traz POD e delivery_code.
  const comprovantes = await persistStopProofs(supabase, upsertedOrder.id as string, stops);
  if (!comprovantes.ok) {
    logger.error(`[Sync] Comprovantes nao gravados: ${comprovantes.erro}: ${comprovantes.mensagem}`);
  }

  return { order: upsertedOrder, paradas };
}

// Sync all active orders
// eslint-disable-next-line @typescript-eslint/no-explicit-any
/**
 * Grava que o provedor nao conhece mais este pedido. Na primeira ocorrencia so
 * registra a contagem em `metadata`; na segunda encerra o pedido local com
 * `EXPIRED` (o status do enum que significa que o provedor descartou o pedido
 * sem executar a entrega) e cria um alerta para o operador conferir.
 *
 * Nao apaga nada: o pedido, as paradas e o historico continuam na base.
 */
async function registrarPedidoAusenteNoProvedor(
  supabase: any,
  orderId: string,
): Promise<{ encerrado: boolean; ocorrencias: number; erro?: string }> {
  const { data: atual, error: erroLeitura } = await supabase
    .from('lalamove_orders')
    .select('id, lalamove_id, status, metadata')
    .eq('id', orderId)
    .maybeSingle();

  if (erroLeitura || !atual) {
    return { encerrado: false, ocorrencias: 0, erro: 'pedido nao encontrado na base local' };
  }

  const meta = (atual.metadata ?? {}) as Record<string, unknown>;
  const ocorrencias = Number(meta.sync_404_ocorrencias ?? 0) + 1;
  const agora = new Date().toISOString();

  if (ocorrencias < SYNC_404_PARA_ENCERRAR) {
    const { error } = await supabase
      .from('lalamove_orders')
      .update({
        metadata: {
          ...meta,
          sync_404_ocorrencias: ocorrencias,
          sync_404_primeira: meta.sync_404_primeira ?? agora,
          sync_404_ultima: agora,
        },
      })
      .eq('id', orderId);
    if (error) return { encerrado: false, ocorrencias, erro: String(error.message ?? error) };
    return { encerrado: false, ocorrencias };
  }

  const { error: erroUpdate } = await supabase
    .from('lalamove_orders')
    .update({
      status: 'EXPIRED',
      updated_at: agora,
      metadata: {
        ...meta,
        sync_404_ocorrencias: ocorrencias,
        sync_404_ultima: agora,
        encerrado_por: 'syncActiveOrders',
        encerrado_em: agora,
        status_anterior_ao_encerramento: atual.status,
      },
    })
    .eq('id', orderId);

  if (erroUpdate) return { encerrado: false, ocorrencias, erro: String(erroUpdate.message ?? erroUpdate) };

  await gravarAlertaComDespacho(supabase, {
    type: 'INTEGRATION_FAILURE',
    severity: 'WARNING',
    title: 'Pedido encerrado: o provedor nao reconhece mais este pedido',
    message:
      `O pedido ${atual.lalamove_id} estava como ${atual.status} aqui, mas a Lalamove ` +
      `respondeu 404 em ${ocorrencias} coletas seguidas. Foi marcado como EXPIRED ` +
      `para parar de contar como entrega em andamento. Confira com a transportadora ` +
      `se houve entrega sem registro.`,
    order_id: orderId,
    metadata: {
      source: 'lalamove-sync-404',
      subtype: 'order_not_found_no_provedor',
      lalamove_id: atual.lalamove_id,
      status_anterior: atual.status,
      ocorrencias,
    },
  });

  return { encerrado: true, ocorrencias };
}

/**
 * Quantas sincronizacoes seguidas o provedor precisa responder 404 antes de o
 * pedido local ser dado como encerrado. Dois 404 em coletas diferentes (10 min
 * de intervalo) descartam a hipotese de resposta avulsa. Antes desta regra, 37
 * de 50 pedidos ficaram "em transito" por quatro meses: a conta Lalamove nao
 * conhecia mais nenhum deles, mas o sistema os tratava como ativos para sempre.
 */
const SYNC_404_PARA_ENCERRAR = 2;

async function syncActiveOrders(
  supabase: any,
): Promise<{ synced: number; errors: string[]; encerrados?: number }> {
  const { data: activeOrders, error } = await supabase
    .from('lalamove_orders')
    .select('id, lalamove_id')
    .in('status', [...STATUS_LIVE]);

  if (error || !activeOrders) {
    logger.error('Error fetching active orders:', error);
    return { synced: 0, errors: [] };
  }

  let synced = 0;
  let encerrados = 0;
  const errors: string[] = [];

  for (const order of activeOrders as { id: string; lalamove_id: string }[]) {
    const result = await getOrder(order.lalamove_id);

    if (result.not_found) {
      // 404 e definitivo: o pedido saiu da conta do provedor (expirado, arquivado
      // ou de outra conta). Nao adianta re-tentar para sempre, nem deixar o
      // pedido "ativo" eternamente ? isso mente na tela e alimenta alerta a cada
      // rodada do monitor. Conta as ocorrencias e, na segunda, encerra.
      const nf = await registrarPedidoAusenteNoProvedor(supabase, order.id);
      if (nf.encerrado) encerrados++;
      else errors.push(`Order ${order.lalamove_id}: ausente no provedor (${nf.ocorrencias}/${SYNC_404_PARA_ENCERRAR})`);
      continue;
    }

    if (result.error) {
      errors.push(`Order ${order.lalamove_id}: ${result.error}`);
      continue;
    }

    // Etapa 031: a gravação das paradas devolve o resultado em vez de sumir no log.
    // Sem isto, uma parada recusada pelo banco deixava o pedido "sincronizado".
    const sincronizado = await syncOrderToDatabase(supabase, result.data as Record<string, unknown>);
    // Etapa 074: `null` = o UPDATE falhou. Antes isso nao entrava no relatorio e a
    // gravacao quebrada ficava invisivel.
    if (sincronizado === null) {
      errors.push(`Order ${order.lalamove_id}: gravação local falhou`);
      continue;
    }
    if (sincronizado.paradas && !sincronizado.paradas.ok) {
      errors.push(`Order ${order.lalamove_id}: paradas não gravadas (${sincronizado.paradas.erro}: ${sincronizado.paradas.mensagem})`);
    }
    synced++;
  }

  return { synced, errors, encerrados };
}

/** Grava a recusa em `rate_limit_logs` — a tela Proteção → Rate Limiting lia uma tabela que nada escrevia. */
async function registrarRecusaDeRede(
  db: { from: (t: string) => { insert: (v: Record<string, unknown>) => PromiseLike<{ error: unknown }> } },
  headers: Headers,
  acesso: NetworkAccess,
  endpoint: string,
): Promise<void> {
  if (!acesso.ip) return;
  const { error } = await db.from('rate_limit_logs').insert({
    ip_address: acesso.ip,
    endpoint,
    blocked: true,
    user_agent: headers.get('user-agent')?.slice(0, 512) ?? null,
    country_code: acesso.country,
  });
  if (error) {
    console.warn('[network-guard] nao registrou rate_limit_logs', String((error as { message?: string }).message ?? error));
  }
}

/**
 * Toda falha desta edge sai no envelope unico do contrato (code/message/fields),
 * igual ao 422 da validacao: antes cada status daqui saia como
 * `{ error: "texto" }`, que o front so lia pelo fallback de
 * `src/lib/edge-error.ts`. Mantem os mesmos headers (CORS + versao) de antes.
 */
function erro(req: Request, message: string, status: number): Response {
  const version = resolveContractVersion(req);
  return jsonResponse(
    buildErrorBody(errorCodeForStatus(status), message, [], version),
    status,
    { ...corsFor(req), 'Content-Type': 'application/json' },
    version,
  );
}

// ========== Main Handler ==========
serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "lalamove-api");
  if (contractRes) return contractRes;
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }

  if (!LALAMOVE_API_KEY || !LALAMOVE_API_SECRET) {
    return erro(req, 'Lalamove API credentials not configured', 500);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const url = new URL(req.url);

    // Contrato de entrada (422 no formato único + versão v1/v2).
    //
    // ATENÇÃO: o contrato é validado sobre o input MESCLADO (query + corpo), não
    // sobre o corpo cru. Todo o tráfego vindo da `lalamove-gateway` é GET sem
    // corpo, com `action` e ids apenas na query
    // (supabase/functions/lalamove-gateway/index.ts:295,306,322): validar só o
    // corpo transformaria 100% desse tráfego em 422 — incluindo o cartão de
    // status do dashboard e o cancelamento de pedido.
    const contractVersion = resolveContractVersion(req);
    trackContractUsage('lalamove-api', contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));

    const rawBody = (parsedBody.value ?? {}) as Record<string, unknown>;
    // A query tem precedência sobre o corpo, como antes desta camada.
    const QUERY_KEYS = ['action', 'orderId', 'driverId', 'quotationId', 'fee'] as const;
    const fromQuery = Object.fromEntries(
      QUERY_KEYS.flatMap((key) => {
        const value = url.searchParams.get(key);
        return value !== null ? [[key, value] as [string, string]] : [];
      }),
    );
    const contract = validateContract(
      getSchema('lalamove-api', contractVersion),
      { ...rawBody, ...fromQuery },
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));

    // `any` no corpo validado preserva os acessos encadeados que já existiam
    // (ex.: body.recipients?.[0]?.name); a FORMA já foi garantida pelo contrato.
    // deno-lint-ignore no-explicit-any
    const { action, ...body } = contract.data as { action: string } & Record<string, any>;

    // C-005: a função só era protegida por `verify_jwt = true` (existe sessão,
    // não que o papel autorize). O cliente é service_role, então a RLS não
    // segurava nada: viewer criava pedido pago, cancelava e repontava o webhook
    // da conta. Papel mínimo por ação, abaixo.
    const PAPEIS_POR_ACAO: Record<string, string[]> = {
      cities: ['viewer'],
      'get-order': ['viewer'],
      'fetch-order': ['viewer'],
      'user-info': ['viewer'],
      'city-info': ['viewer'],
      'get-driver': ['viewer'],
      quotation: ['operator'],
      'comparar-cotacao': ['operator'],
      order: ['operator'],
      cancel: ['operator'],
      'edit-order': ['operator'],
      'change-driver': ['manager'],
      'priority-fee': ['manager'],
      'fetch-orders-bulk': ['manager'],
      sync: ['manager'],
      'set-webhook': ['admin'],
      'webhook-selftest': ['admin'],
    };
    const papeisAceitos = PAPEIS_POR_ACAO[action];
    const authHeader = req.headers.get('Authorization') ?? '';
    const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    // Chamadas internas (job-worker) usam a service_role e não têm linha em
    // user_roles — sem esta saída o sync de pedidos pararia.
    const chamadorServico = serviceKey.length > 0 && bearer === serviceKey;
    if (papeisAceitos && !chamadorServico) {
      const authCheck = await requireRole(req, papeisAceitos, corsFor(req));
      if (authCheck.error) return authCheck.error;
    }

    // QA-143 (A-058): ate aqui `ip_whitelist` e `geo_blocks` eram telas que nada
    // aplicava — IP fora da lista criava pedido pago. A guarda roda depois do
    // papel (nao gasta um round-trip com quem ja foi barrado) e antes da acao.
    // Fail-open deliberado dentro de `checkNetworkAccess`: falha da RPC nao pode
    // derrubar a operacao inteira.
    if (!chamadorServico) {
      const acesso = await checkNetworkAccess(supabase, req.headers, {
        log: (msg, meta) => console.warn(msg, JSON.stringify(meta)),
      });
      if (!acesso.allowed) {
        await registrarRecusaDeRede(adminDb, req.headers, acesso, action);
        // `NETWORK_ACCESS_DENIED` nao existe em ERROR_CODES: segue no inicio da
        // message para o envelope nao perder o motivo da recusa.
        return erro(req, `NETWORK_ACCESS_DENIED: ${mensagemDeRecusa(acesso)}`, 403);
      }
    }

    // Item 804: o UUID de correlacao que o front mandou em `x-request-id` vira o
    // `Request-ID` enviado a Lalamove. Invalido/ausente -> UUID novo (padrao).
    requestIdDaRequisicao = acceptRequestId(req.headers.get('x-request-id'));

    let result: ApiResult;

    switch (action) {
      // --- Cities & Services ---
      case 'cities':
        result = await getCities();
        break;

      // --- Quotations ---
      case 'quotation':
        // body ja passou pelo contrato (_shared/schemas.ts, lalamoveApiV1); a validacao de forma
        // fica com a propria API (422 com o campo exato).
        {
          // serviceType fora do catalogo BR e erro de entrada: 400 antes de gastar chamada.
          const pre = sanitizeSpecialRequests(String(body.serviceType ?? ''));
          if (pre.error) {
            return erro(req, pre.error, 400);
          }
        }
        result = await createQuotation(body as unknown as QuotationRequest);
        // Item 557: a cotacao existia so na resposta. Sem gravar, fechar a tela
        // perdia o preco e o operador nao tinha como saber quando expirava.
        await persistirCotacao(req, body as unknown as QuotationRequest, result);
        break;

      // Item AI-4.7r: cota o mesmo trecho nas duas APIs e devolve a diferenca.
      // A UAPI roda em outra edge, entao a comparacao e best-effort: se ela nao
      // responder, a cotacao v3 ainda volta para o operador.
      case 'comparar-cotacao': {
        const trecho = body as unknown as QuotationRequest;
        if (!Array.isArray(trecho?.stops) || trecho.stops.length < 2) {
          return erro(req, 'stops precisa ter origem e destino', 400);
        }
        result = await createQuotation(trecho);
        const cotacaoV3 = (result as { data?: unknown }).data as { total?: unknown } | undefined;
        const v3 = (cotacaoV3 ?? {}) as Record<string, unknown>;
        const primeira = trecho.stops[0]?.coordinates;
        const ultima = trecho.stops[trecho.stops.length - 1]?.coordinates;
        const uapi = await cotarNaUapi(req, {
          from: primeira ? { lat: Number(primeira.lat), lng: Number(primeira.lng) } : undefined,
          to: ultima ? { lat: Number(ultima.lat), lng: Number(ultima.lng) } : undefined,
          service_id: trecho.serviceType,
          send_time: trecho.scheduleAt,
        });
        const comparacao = compararCotacoes(
          v3 as { total?: string | number | null },
          uapi ?? { ret: -1, msg: 'lalamove-uapi indisponivel' },
        );
        result = { ...result, comparacao } as unknown as ApiResult;
        break;
      }

      // --- Conta (gateway `user`/`vehicles`/`service_areas`) ---
      case 'user-info':
        result = await getUserInfo();
        break;

      case 'city-info':
        result = await getCityInfo();
        break;

      // --- Orders ---
      case 'order': {
        // Item 99: cotacao velha/vencida nunca vira pedido — o operador recotiza
        // com o mesmo trecho em um clique, e o preco novo aparece na tela.
        let effectiveQuotationId = body.quotationId;
        const cotacaoAnterior = effectiveQuotationId
          ? await getQuotation(effectiveQuotationId).catch(() => null)
          : null;
        const cotacaoDados = (cotacaoAnterior?.data as Record<string, unknown> | undefined)?.data as
          | Record<string, unknown>
          | undefined;

        if (cotacaoDados) {
          const vencida = quotationExpired(cotacaoDados.expiresAt);
          const idade = quotationAgeMs(cotacaoDados.expiresAt);
          if (vencida || (idade !== null && idade > limiteDeIdadeDaCotacao())) {
            const recotacao = await requeriedQuotation(cotacaoDados);
            if (!recotacao?.quotationId) {
              return jsonResponse({
                error: 'A cotacao venceu e nao foi possivel recotar automaticamente. Cote novamente para seguir.',
                code: 'QUOTATION_EXPIRED',
              }, 409, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
            }
            const precoAntigo = (cotacaoDados.priceBreakdown as Record<string, string> | undefined)?.total ?? null;
            const precoNovo = (recotacao.priceBreakdown as Record<string, string> | undefined)?.total ?? null;
            logger.log('[lalamove-api] Cotacao recotada antes do pedido', {
              de: effectiveQuotationId,
              para: recotacao.quotationId,
              vencida,
              precoAntigo,
              precoNovo,
            });
            if (precoAntigo !== null && precoNovo !== null && precoAntigo !== precoNovo) {
              // Preco mudou: o operador precisa ver o novo valor antes de pagar.
              return jsonResponse({
                error: 'O preco da cotacao mudou. Revise o novo valor e confirme de novo.',
                code: 'QUOTATION_PRICE_CHANGED',
                quotationId: recotacao.quotationId,
                stopIds: (recotacao.stops as Array<{ stopId?: string }> | undefined)?.map((s) => s.stopId) ?? [],
                previousTotal: precoAntigo,
                totalFee: precoNovo,
                totalFeeCurrency: (recotacao.priceBreakdown as Record<string, string> | undefined)?.currency ?? 'BRL',
                expiresAt: recotacao.expiresAt ?? null,
              }, 409, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
            }
            effectiveQuotationId = recotacao.quotationId as string;
            // O stopId e da cotacao: createOrder com o stopId da cotacao antiga
            // aponta para parada que a Lalamove nao conhece na nova. Os stops
            // recotados vem do que a cotacao guardou (remetente + destinatarios,
            // na ordem), entao troca so o id de cada parada correspondente.
            const stopsRecotados = Array.isArray(recotacao.stops)
              ? (recotacao.stops as Array<{ stopId?: string }>)
              : [];
            if (stopsRecotados.length >= 2) {
              const stopIdDe = (indice: number) =>
                typeof stopsRecotados[indice]?.stopId === 'string' ? stopsRecotados[indice].stopId : null;
              const pedidoMutavel = body as unknown as OrderRequest;
              const remetente = stopIdDe(0);
              if (remetente && pedidoMutavel.sender) pedidoMutavel.sender.stopId = remetente;
              const destinatarios = Array.isArray(pedidoMutavel.recipients) ? pedidoMutavel.recipients : [];
              destinatarios.forEach((destinatario, indice) => {
                const novo = stopIdDe(indice + 1);
                if (novo) destinatario.stopId = novo;
              });
            }
          }
        }

        let linhaAprovacao: string | null = null;
        // E407 (DD-13): ate o teto e dentro da Grande SP, a corrida sai sem
        // aprovacao. Acima do teto ou fora da regiao, ela NAO pode ser criada
        // aqui: fica pendente ate a Coordenacao de Logistica (manager, 2o fator)
        // aprovar. A trava mora antes do createOrder — nada e chamado na
        // Lalamove enquanto o valor estiver acima do teto.
        //
        // O valor e o da cotacao que a Lalamove devolveu (fonte da verdade do
        // preco), nunca o que o navegador informou. A regiao e decidida pela
        // coordenada das paradas: a da cotacao quando existe, senao a que a
        // tela capturou no autocomplete (metadata). Sem coordenada nao ha como
        // afirmar que e Grande SP — a corrida fica pendente.
        {
          const precoCotado = Number(cotacaoDados?.priceBreakdown && (cotacaoDados.priceBreakdown as Record<string, string>).total);
          if (!cotacaoDados || !Number.isFinite(precoCotado) || precoCotado <= 0) {
            return jsonResponse({
              error: 'Nao foi possivel confirmar o valor da corrida antes de cria-la. Cote novamente.',
              code: 'COTACAO_INVALIDA_PARA_TETO',
            }, 409, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
          }

          const { data: decisao, error: erroTeto } = await supabase.rpc('corrida_avaliar_teto', {
            p_valor: precoCotado,
            p_idempotencia: effectiveQuotationId ?? (cotacaoDados.quotationId as string | undefined) ?? null,
            p_quotation_id: effectiveQuotationId ?? null,
            p_stops: (cotacaoDados.stops as unknown[]) ?? [],
            p_stops_metadata: {
              pickup: ((body as Record<string, unknown>).metadata as Record<string, unknown> | undefined)?.pickupAddressComponents ?? null,
              delivery: ((body as Record<string, unknown>).metadata as Record<string, unknown> | undefined)?.deliveryAddressComponents ?? null,
            },
          });
          const linha = Array.isArray(decisao) ? (decisao[0] as Record<string, unknown> | undefined) : (decisao as Record<string, unknown> | null);
          if (erroTeto || !linha || typeof linha.status !== 'string') {
            logger.error('[lalamove-api] Trava do teto da corrida indisponivel', { erro: erroTeto?.message ?? null });
            return jsonResponse({
              error: 'Nao foi possivel aplicar a regra do teto da corrida agora. Tente novamente em instantes.',
              code: 'TETO_INDISPONIVEL',
            }, 503, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
          }

          if (linha.status === 'pendente' || linha.status === 'recusada') {
            return jsonResponse({
              error: linha.motivo_descricao ?? 'Corrida aguardando aprovacao da Coordenacao de Logistica.',
              code: 'CORRIDA_AGUARDANDO_APROVACAO',
              aprovacaoId: linha.aprovacao_id ?? null,
              status: linha.status,
              motivo: linha.motivo ?? null,
              valor: linha.valor ?? precoCotado,
              teto: linha.teto ?? null,
            }, 202, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
          }
          // A corrida aprovada so pode nascer UMA vez: consome a aprovacao no banco
          // (atualiza onde status='aprovada') antes de chamar a Lalamove. Duas chamadas
          // simultaneas do mesmo pedido: so uma consome; a outra recebe 409 e nao cobra.
          if ((linha.status === 'aprovada' || linha.status === 'consumida') && linha.aprovacao_id) {
            const { data: consumo, error: erroConsumo } = await supabase.rpc('corrida_consumir_aprovacao_para_criar', {
              p_aprovacao_id: linha.aprovacao_id,
              p_valor: precoCotado,
            });
            const r = Array.isArray(consumo) ? (consumo[0] as Record<string, unknown> | undefined) : (consumo as Record<string, unknown> | null);
            if (erroConsumo || !r) {
              logger.error('[lalamove-api] Falha ao consumir aprovacao da corrida', { erro: erroConsumo?.message ?? null });
              return jsonResponse({
                error: 'Nao foi possivel confirmar a aprovacao da corrida agora. Tente novamente.',
                code: 'TETO_INDISPONIVEL',
              }, 503, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
            }
            if (r.resultado !== 'ok') {
              return jsonResponse({
                error: 'Esta corrida ja foi aprovada e criada em outra chamada.',
                code: 'APROVACAO_JA_CONSUMIDA',
              }, 409, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
            }
            linhaAprovacao = String(linha.aprovacao_id);
          }
        }


        result = await createOrder({ ...(body as unknown as OrderRequest), quotationId: effectiveQuotationId });
        if (result.data && !result.error) {
          const orderData = (result.data as Record<string, unknown>).data as Record<string, unknown>;
          const priceBreakdown = orderData.priceBreakdown as Record<string, string> | undefined;
          const distance = orderData.distance as Record<string, string> | undefined;
          const stops = orderData.stops as Array<Record<string, unknown>> | undefined;
          
          // body.metadata carrega os campos do formulário (Guardian: auto-aviso ao
          // fornecedor; threshold de parada; exige POD) — nunca eram persistidos
          // aqui, então check-driver-alerts sempre lia null/default pra eles.
          const requestMetadata = (body as Record<string, unknown>).metadata as Record<string, unknown> | undefined;

          // Etapa 015 (C-014): o serviceType do catalogo v3 (14 valores) nao existe
          // no enum vehicle_type (4 valores). Gravar o cru aqui fazia o insert ser
          // recusado com 22P02 e o erro era descartado — o pedido pago na Lalamove
          // ficava fora do banco. Agora o tipo comercial vai para service_type e o
          // enum recebe o equivalente valido.
          const { data: insertedOrder, error: insertError } = await supabase.from('lalamove_orders').insert({
            lalamove_id: orderData.orderId,
            quotation_id: effectiveQuotationId,
            status: orderData.status, // ASSIGNING_DRIVER
            pickup_address: stops?.[0]?.address || 'N/A',
            delivery_address: stops?.[1]?.address || 'N/A',
            customer_name: stops?.[1]?.name || body.recipients?.[0]?.name || 'N/A',
            customer_phone: stops?.[1]?.phone || body.recipients?.[0]?.phone,
            share_link: orderData.shareLink as string || null,
            total_cost: priceBreakdown ? parseFloat(priceBreakdown.total) : 0,
            distance_meters: distance ? parseInt(distance.value) : null,
            service_type: toServiceTypeColumn(body.serviceType),
            vehicle_type: toVehicleTypeEnum(body.serviceType),
            metadata: orderData.metadata || {},
            internal_order_id: requestMetadata?.internalOrderId as string ?? null,
            auto_notify_supplier: requestMetadata?.autoNotifySupplier as boolean ?? false,
            supplier_contact: requestMetadata?.supplierContact as string ?? null,
            stalled_threshold_minutes: requestMetadata?.stalledThresholdMinutes as number ?? 15,
            requires_pod: requestMetadata?.requiresPod as boolean ?? true,
            // Etapa 13/36: place_id e componentes resolvidos pelo autocomplete no
            // formulário. Sem isso o pedido fica só com lat/lng da cotação, sem
            // identidade do endereço nem bairro/cidade para auditar.
            pickup_place_id: (requestMetadata?.pickupPlaceId as string) ?? null,
            delivery_place_id: (requestMetadata?.deliveryPlaceId as string) ?? null,
            pickup_address_components: (requestMetadata?.pickupAddressComponents as Record<string, string>) ?? null,
            delivery_address_components: (requestMetadata?.deliveryAddressComponents as Record<string, string>) ?? null,
            // Etapa 36 (D1): o responsavel pela coleta sai da tela para o banco.
            // Sem esta coluna o aviso "motorista a caminho" nao tinha a quem ir
            // quando ninguem preenchia o contato pelo CRM.
            pickup_contact_name: (requestMetadata?.pickupContactName as string) || null,
            pickup_contact_phone: (requestMetadata?.pickupContactPhone as string) || null,
            // Etapa 90: override por pedido dos padroes de geo_defaults. NULL = herda.
            approach_radius_m: typeof requestMetadata?.approachRadiusM === 'number' ? requestMetadata.approachRadiusM as number : null,
            approach_eta_min: typeof requestMetadata?.approachEtaMin === 'number' ? requestMetadata.approachEtaMin as number : null,
            notify_delivery_contact: typeof requestMetadata?.notifyDeliveryContact === 'boolean' ? requestMetadata.notifyDeliveryContact as boolean : null,
            // Item 849: a data agendada era enviada so a cotacao e nunca chegava
            // ao banco. `scheduled_at` alimenta o lembrete ao motorista
            // (auto-notices), o alerta de atraso do job-worker e a sincronizacao
            // com o Bitrix — todos liam null.
            scheduled_at: typeof (body as Record<string, unknown>).scheduleAt === 'string'
              ? (body as Record<string, unknown>).scheduleAt as string
              : null,
          }).select('id').single();
          // E407: corrida que passou por aprovacao fica ligada a pendencia que a liberou.
          if (insertedOrder?.id && (linhaAprovacao as string | null)) {
            const { error: vinculoError } = await supabase
              .from('corrida_aprovacoes')
              .update({ order_id: insertedOrder.id as string })
              .eq('id', linhaAprovacao as string);
            if (vinculoError) {
              logger.warn('[lalamove-api] Aprovacao da corrida nao vinculada ao pedido:', vinculoError.message);
            }
          }

          // Item 557: a cotacao que virou pedido nao pode continuar valida —
          // consumida, ela deixa de aparecer como "cotacao aberta" e passa a
          // apontar para o pedido que nasceu dela.
          if (insertedOrder?.id) {
            const { error: consumoError } = await supabase
              .from('lalamove_quotations')
              .update({
                status: 'CONSUMED',
                order_id: insertedOrder.id as string,
                consumed_at: new Date().toISOString(),
              })
              .eq('quotation_id', effectiveQuotationId);
            if (consumoError) {
              logger.warn('[lalamove-api] Cotacao nao marcada como consumida:', consumoError.message);
            }
          }

          // Pedido pago sem linha local = invisivel para acompanhamento, cobranca e
          // alertas. Nao adianta engolir: o operador precisa saber que a gravacao falhou.
          if (insertError) {
            logger.error('Falha ao gravar o pedido da Lalamove no banco:', {
              orderId: orderData.orderId,
              serviceType: body.serviceType ?? null,
              code: insertError.code,
              message: insertError.message,
            });
            // AI-2.3: o 500 na tela some quando o operador fecha o modal — e o
            // pedido ja foi cobrado. O alerta fica no painel ate alguem reconciliar.
            try {
              await gravarAlertaComDespacho(supabase, {
                type: 'INTEGRATION_FAILURE',
                severity: 'CRITICAL',
                title: 'Pedido pago na Lalamove fora do banco',
                message: `O pedido ${orderData.orderId} foi criado e cobrado na Lalamove mas o registro local falhou (${insertError.code ?? 'sem codigo'}): ${insertError.message}. Registre o ID e reconcilie manualmente.`,
                metadata: {
                  lalamove_id: orderData.orderId,
                  share_link: orderData.shareLink ?? null,
                  service_type: body.serviceType ?? null,
                  pg_code: insertError.code ?? null,
                  db_sync: false,
                },
              });
            } catch (_) { /* o alerta e best-effort; o log acima e a garantia */ }
            return jsonResponse({
              error: 'O pedido foi criado na Lalamove, mas nao foi possivel grava-lo aqui. Registre o ID abaixo antes de fechar a tela.',
              code: 'ORDER_NOT_PERSISTED',
              orderId: orderData.orderId,
              shareLink: orderData.shareLink ?? null,
            }, 500, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
          }

          // As coordenadas reais vêm da resposta da Lalamove (a cotação geocodifica).
          // Antes disto pickup_/delivery_latitude ficavam sempre NULL e o /map não
          // desenhava os marcadores de coleta e entrega de nenhum pedido.
          // Item 36: sem as linhas de `lalamove_stops` nada tipifica a parada, entao
          // o comprovante que o motorista manda por WhatsApp morria no inbox
          // ("comprovante_sem_tipificacao") e o webhook de POD/POP nao tinha onde
          // gravar. O pedido guardava pickup_/delivery_address inline e a tabela
          // ficava vazia desde sempre.
          if (insertedOrder?.id) {
            const paradas = stopsCoords(stops);
            if (paradas.length > 0) {
              // Nao ha unique (order_id, stop_index) em producao, entao upsert nao
              // serve: so grava quando o pedido ainda nao tem parada nenhuma.
              const { count: paradasExistentes } = await supabase
                .from('lalamove_stops')
                .select('id', { count: 'exact', head: true })
                .eq('order_id', insertedOrder.id as string);
              if ((paradasExistentes ?? 0) === 0) {
                const { error: stopsError } = await supabase.from('lalamove_stops').insert(
                  paradas.map((s, index) => ({
                    order_id: insertedOrder.id as string,
                    stop_index: index,
                    stop_id: s.stopId,
                    address: s.address ?? 'N/A',
                    latitude: s.lat,
                    longitude: s.lng,
                    contact_name: s.name,
                    contact_phone: s.phone,
                  })),
                );
                if (stopsError) {
                  logger.error('Paradas do pedido nao gravadas:', {
                    orderId: orderData.orderId,
                    code: stopsError.code,
                    message: stopsError.message,
                  });
                }
              }
            }

            await persistOrderCoordinates(supabase, insertedOrder.id as string, stops, {
              pickupPlaceId: requestMetadata?.pickupPlaceId as string | undefined,
              deliveryPlaceId: requestMetadata?.deliveryPlaceId as string | undefined,
              // Etapa 35/36: a atribuição do geocode do autocomplete (google:/mapbox:)
              // não pode ser sobrescrita para 'lalamove' — sem isso o custo do geocode
              // é contabilizado no provedor errado (etapa 93).
              pickupGeocodeProvider: requestMetadata?.geocodeProvider as string | undefined,
              pickupGeocodePrecision: requestMetadata?.pickupGeocodePrecision as string | undefined,
              deliveryGeocodeProvider: requestMetadata?.geocodeProvider as string | undefined,
              deliveryGeocodePrecision: requestMetadata?.deliveryGeocodePrecision as string | undefined,
            });
            // Etapa 37: pedidos de bitrix24/uapi_import/n8n chegam sem lat/lng. Se a
            // Lalamove não devolveu coordenada, geocodifica aqui e marca para revisão
            // quando a precisão não for confiável.
            if (stopsCoords(stops).every((c) => c.lat === null)) {
              const patch = await geocodeOrderFallback(
                stops?.[0]?.address as string | undefined,
                stops?.[1]?.address as string | undefined,
                { supabaseUrl: SUPABASE_URL, serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY },
              );
              if (Object.keys(patch).length > 0) {
                const { error: geoErr } = await supabase
                  .from('lalamove_orders').update(patch).eq('id', insertedOrder.id);
                if (geoErr) logger.error('Error saving geocode fallback:', geoErr);
                if (patch.requires_address_review === true) {
                  await gravarAlertaComDespacho(supabase, {
                    type: 'APPROVAL_REQUIRED',
                    severity: 'WARNING',
                    title: 'Endereço impreciso no pedido',
                    message: `O pedido ${orderData.orderId} entrou sem coordenada e o endereço geocodificado não tem precisão suficiente. Revise antes de despachar.`,
                    metadata: { order_id: insertedOrder.id, source: 'geocode_fallback', precision: patch.geocode_precision },
                  });
                }
              }
            }
          }
        }
        break;
      }

      case 'get-order': {
        const orderId = body.orderId as string;
        result = await getOrder(orderId);
        if (result.data && !result.error) {
          await syncOrderToDatabase(supabase, result.data as Record<string, unknown>);
        }
        break;
      }

      // Fetch order from Lalamove by ID and UPSERT into database (for importing history)
      case 'fetch-order': {
        const fetchOrderId = body.orderId as string;
        result = await getOrder(fetchOrderId);
        if (result.data && !result.error) {
          const saved = await upsertOrderToDatabase(supabase, result.data as Record<string, unknown>);
          // Sem erro a tela anunciava "importada" e o job encerrava sem nova tentativa.
          if (!saved) return erro(req, 'Pedido encontrado na Lalamove, mas nao foi gravado aqui. Tente novamente.', 500);
          result = { data: { lalamove: (result.data as Record<string, unknown>).data, saved }, status: 200 };
        }
        break;
      }

      // Bulk fetch multiple orders by IDs
      case 'fetch-orders-bulk': {
        const orderIds: string[] = body.orderIds || [];
        const results: { orderId: string; success: boolean; error?: string; skipped?: boolean }[] = [];
        const ids = orderIds.slice(0, 50); // Max 50 per call
        // 50 ids em serie ja gastam 10s so nas pausas de 200ms; sem teto
        // agregado a requisicao inteira estoura o limite da plataforma.
        const bulkDeadline = Date.now() + BULK_DEADLINE_MS;
        for (const oid of ids) {
          if (Date.now() >= bulkDeadline) {
            // Reportado, nunca omitido: o chamador sabe o que nao foi importado.
            results.push({
              orderId: oid,
              success: false,
              skipped: true,
              error: `deadline de ${BULK_DEADLINE_MS}ms do lote esgotado`,
            });
            continue;
          }
          const r = await getOrder(oid);
          if (r.data && !r.error) {
            const saved = await upsertOrderToDatabase(supabase, r.data as Record<string, unknown>);
            results.push(saved
              ? { orderId: oid, success: true }
              : { orderId: oid, success: false, error: 'gravação local falhou' });
          } else {
            results.push({ orderId: oid, success: false, error: r.error });
          }
          // Small delay to respect rate limits
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        result = { data: { processed: results.length, results }, status: 200 };
        break;
      }

      case 'edit-order': {
        { const { error: re } = await requireRole(req, ['admin', 'manager', 'operator'], corsFor(req)); if (re) return re; }
        const editOrderId = body.orderId as string;
        // `orderId` identifica o pedido na URL do PATCH e não pode viajar
        // dentro do `data` enviado à Lalamove.
        const editPatch: Record<string, unknown> = { ...body };
        delete editPatch.orderId;
        // Numero que sai da tela mascarado volta a ser o guardado aqui, na borda, antes da
        // Lalamove. Sem numero guardado a edicao e recusada com 422.
        if (Array.isArray(editPatch.stops)) {
          const stops = await completarTelefones(editPatch.stops, async () => {
            const { data, error } = await supabase
              .from('lalamove_stops')
              .select('stop_index, stop_id, contact_phone, remarks, lalamove_orders!inner(lalamove_id)')
              .eq('lalamove_orders.lalamove_id', editOrderId);
            if (error) throw error;
            return data ?? [];
          });
          if (!stops) return erro(req, 'Telefone da parada nao encontrado. Informe o numero, no telefone ou na observacao, e tente de novo.', 422);
          editPatch.stops = stops;
        }
        result = await editOrder(editOrderId, editPatch);
        break;
      }

      case 'cancel': {
        { const { error: re } = await requireRole(req, ['admin', 'manager', 'operator'], corsFor(req)); if (re) return re; }
        const cancelOrderId = body.orderId as string;

        // Valid cancellation reasons per Lalamove v3 spec + internal audit
        const VALID_CANCEL_REASONS = [
          'USER_REQUESTED', 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE',
          'DRIVER_ASKED_CHANGE', 'DRIVER_ASKED_CANCEL', 'DRIVER_RUDE',
          'DRIVER_ASKED_FOR_MORE_MONEY', 'DELIVERY_ETA_TOO_LONG',
          'PRICE_TOO_HIGH', 'INCORRECT_ORDER_DETAILS', 'MISTAKEN_ORDER',
          'WRONG_ADDRESS', 'NO_CAPACITY', 'OTHER',
        ] as const;
        const rawReason = typeof body.reason === 'string' ? body.reason : 'USER_REQUESTED';
        const cancellationReason = (VALID_CANCEL_REASONS as readonly string[]).includes(rawReason)
          ? rawReason
          : 'OTHER';
        const cancellationNotes = typeof body.notes === 'string' && body.notes.trim().length > 0
          ? body.notes.trim().slice(0, 1000)
          : null;

        // Etapa 259 (item 549): a tela ja bloqueia o cancelamento depois da
        // coleta, mas a edge nao — o mesmo pedido cancelavel pela API direta
        // voltava so com erro generico da Lalamove. Mesma regra da fonte unica
        // do front (`src/lib/lalamoveOrderEdit.ts`): ate a coleta.
        const { data: pedidoLocal, error: erroPedido } = await supabase
          .from('lalamove_orders')
          .select('status')
          .eq('lalamove_order_id', cancelOrderId)
          .maybeSingle();
        if (erroPedido) {
          logger.error('[lalamove-api] cancel: falha ao ler o status local', erroPedido);
          // `ERR_ORDER_STATUS_UNKNOWN` nao existe em ERROR_CODES: segue no
          // inicio da message (como em evaluate-driver) para a tela continuar
          // distinguindo "nao consegui ler o status" de falha generica.
          return erro(req, 'ERR_ORDER_STATUS_UNKNOWN: Nao foi possivel confirmar o status do pedido', 500);
        }
        const statusLocal = pedidoLocal?.status ?? null;
        if (statusLocal === 'PICKED_UP' || statusLocal === 'DELIVERING' || statusLocal === 'ON_GOING') {
          return jsonResponse({
            error: 'Cancelamento indisponivel apos a coleta. Acione o suporte Lalamove.',
            code: 'ERR_CANCELLATION_FORBIDDEN',
            status: statusLocal,
          }, 409, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
        }

        result = await cancelOrder(cancelOrderId);
        if (!result.error) {
          // Extract caller from JWT for audit trail (best-effort)
          let cancelledBy: string | null = null;
          try {
            const authHeader = req.headers.get('Authorization') || '';
            const token = authHeader.replace(/^Bearer\s+/i, '');
            if (token) {
              const { data: userData } = await supabase.auth.getUser(token);
              cancelledBy = userData.user?.id ?? null;
            }
          } catch (_) { /* audit is best-effort */ }

          // A coluna lalamove_orders.status e o enum order_status, que grafa
          // 'CANCELLED' (dois L) — 'CANCELED' (grafia da API v3) e rejeitado com
          // 22P02 e o UPDATE inteiro voltava atras. Ver statusMap acima e
          // lalamove-webhook/index.ts, que ja traduzem a grafia.
          // 843: o aviso ao motorista depende de quem estava dirigindo o pedido.
          // Leitura separada porque `.update().select()` bate na RLS (item 856).
          const { data: pedidoCancelado } = await supabase
            .from('lalamove_orders')
            .select('id, driver_id, customer_name')
            .eq('lalamove_id', cancelOrderId)
            .maybeSingle();

          const { error: cancelUpdateError } = await supabase
            .from('lalamove_orders')
            .update({
              status: 'CANCELLED',
              cancellation_reason: cancellationReason,
              cancellation_notes: cancellationNotes,
              cancelled_by: cancelledBy,
              cancelled_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq('lalamove_id', cancelOrderId);

          if (cancelUpdateError) {
            // O pedido JA foi cancelado na Lalamove: devolver erro puro faria o
            // operador achar que nada aconteceu e tentar de novo. Devolvemos
            // sucesso parcial explicito e registramos para reconciliar depois.
            logger.error('Cancel: pedido cancelado na Lalamove mas Update no banco falhou', {
              orderId: cancelOrderId,
              error: cancelUpdateError.message,
              code: cancelUpdateError.code,
            });
            try {
              await gravarAlertaComDespacho(supabase, {
                type: 'ORDER_CANCELLED',
                severity: 'CRITICAL',
                title: 'Cancelamento na Lalamove sem reflexo no banco',
                message: `Pedido ${cancelOrderId} foi cancelado na Lalamove mas o status local nao foi gravado: ${cancelUpdateError.message}`,
                metadata: {
                  lalamove_id: cancelOrderId,
                  pg_code: cancelUpdateError.code,
                  cancellation_reason: cancellationReason,
                  db_sync: false,
                },
              });
            } catch (_) { /* o alerta e best-effort; o log acima e a garantia */ }
            result = {
              ...result,
              warning: 'Pedido cancelado na Lalamove, mas a gravacao local falhou; a reconciliacao corrige no proximo sync.',
              db_sync: false,
            };
          } else {
            const pedido = pedidoCancelado as
              { id?: string | null; driver_id?: string | null; customer_name?: string | null } | null;
            const pedidoId = pedido?.id ?? null;
            const motoristaId = pedido?.driver_id ?? null;

            // 843: cancelar pelo painel nao avisava o motorista nem a equipe. O
            // aviso sai no caminho de sucesso do UPDATE; o ramo de falha ja
            // registra o alerta CRITICO proprio para reconciliar depois.
            const motivo = cancellationNotes
              ? `${cancellationReason} - ${cancellationNotes}`
              : cancellationReason;

            try {
              if (motoristaId) {
                const aviso = await notifyDriver(supabase, {
                  event: 'ORDER_CANCELLED',
                  driverId: motoristaId,
                  orderId: pedidoId,
                  variables: { cancellation_reason: cancellationReason },
                  requestId: requestIdDaRequisicao,
                });
                logger.log('Cancel: aviso ao motorista', {
                  orderId: cancelOrderId,
                  outcome: aviso.outcome,
                  reason: aviso.reason,
                  channel: aviso.channel,
                });
              }
            } catch (erro) {
              logger.error('Cancel: aviso ao motorista falhou', {
                orderId: cancelOrderId,
                erro: String(erro),
              });
            }

            try {
              // Item 846: mesma fila do webhook (AI-B19/DT-06). O fetch sincrono
              // a `send-notification` prendia o cancelamento na lentidao da edge.
              await gravarAlertaComDespacho(supabase, {
                type: 'ORDER_CANCELLED',
                severity: 'WARNING',
                title: 'Pedido cancelado pelo painel',
                message: `Pedido ${cancelOrderId} para ${pedido?.customer_name || 'cliente'} ` +
                  `cancelado pelo painel. Motivo: ${motivo}`,
                driver_id: motoristaId,
                order_id: null,
                metadata: {
                  lalamove_id: cancelOrderId,
                  cancellation_reason: cancellationReason,
                  cancelled_by: cancelledBy,
                  driver_id: motoristaId,
                  db_sync: true,
                },
              });
            } catch (alertaErro) {
              logger.error('Cancel: alerta da equipe falhou', {
                orderId: cancelOrderId,
                erro: String(alertaErro),
              });
            }

            // LA-06: o cancelamento pelo painel acontece em transacao propria e
            // nao passa pelo webhook; sem isto o Loggi que pediu a corrida nunca
            // saberia que ela nao vai sair.
            try {
              const origem = pedidoId ? await lerPedidoCorrida(supabase, pedidoId) : null;
              const malha = await publicarTransicao(supabase, {
                corrida_id: pedidoId ?? cancelOrderId,
                lalamove_id: cancelOrderId,
                motorista_id: motoristaId ?? null,
                pedido_origem_id: origem?.pedido_origem_id ?? null,
                motorista_primeiro_nome: origem?.motorista_primeiro_nome ?? null,
                veiculo_placa: origem?.veiculo_placa ?? null,
                motivo,
                atualizado_em: new Date().toISOString(),
                de: null,
                para: 'CANCELLED',
              });
              if (malha.falhas > 0) {
                logger.error('Cancel: corrida.status nao publicado', {
                  orderId: cancelOrderId,
                  erro: malha.erro,
                });
              }
            } catch (malhaErro) {
              logger.error('Cancel: falha ao avisar a malha', {
                orderId: cancelOrderId,
                erro: String(malhaErro),
              });
            }
          }
        }
        break;
      }

      // --- Priority Fee (Doc §5) — só pode aumentar, nunca reduzir. ---
      case 'priority-fee': {
        { const { error: re } = await requireRole(req, ['admin', 'manager', 'operator'], corsFor(req)); if (re) return re; }
        const pfOrderId = body.orderId as string;
        // `fee` é o nome que a lalamove-gateway envia na query (src/lib/lalamove-api.ts:133).
        const rawAmount = body.amount ?? body.priorityFee ?? body.fee;
        const reason = typeof body.reason === 'string' ? body.reason.slice(0, 200) : null;

        if (!pfOrderId || rawAmount === undefined || rawAmount === null) {
          return erro(req, 'orderId e amount são obrigatórios', 400);
        }

        // Validação numérica: > 0, até 2 casas decimais, teto de segurança R$500.
        const amountNum = Number.parseFloat(String(rawAmount));
        if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 500) {
          return erro(req, 'Valor inválido (deve ser numérico, > 0 e ≤ 500)', 400);
        }
        const amountStr = amountNum.toFixed(2);

        // Busca fee atual para validar aumento monotônico e auditar.
        const { data: current } = await adminDb
          .from('lalamove_orders')
          .select('id, priority_fee, currency')
          .eq('lalamove_id', pfOrderId)
          .maybeSingle();

        const previous = current?.priority_fee != null ? Number(current.priority_fee) : null;
        if (previous !== null && amountNum <= previous) {
          return erro(req, `Novo valor deve ser maior que o atual (R$ ${previous.toFixed(2)})`, 400);
        }

        // Identifica o usuário para trilha de auditoria.
        const pfAuthHeader = req.headers.get('Authorization') || '';
        const pfToken = pfAuthHeader.replace(/^Bearer\s+/i, '');
        let changedBy: string | null = null;
        if (pfToken) {
          const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
          const { data: u } = await supabaseAuth.auth.getUser(pfToken);
          changedBy = u?.user?.id ?? null;
        }

        // Chamada à API oficial Lalamove.
        result = await addPriorityFee(pfOrderId, amountStr);
        // So persiste se a Lalamove ACEITOU. Gravar mesmo com recusa criava um valor
        // fantasma em `lalamove_orders.priority_fee`, e como a regra acima e monotona
        // (novo > atual) esse fantasma bloqueava as tentativas legitimas seguintes.
        if (result.error) {
          logger.error('Priority fee recusada pela Lalamove; nada gravado localmente', {
            lalamove_id: pfOrderId,
            amount: amountStr,
            status: result.status,
            attempts: result.attempts,
            error: result.error,
          });
          break;
        }


        // Persistência local (fire-and-forget não é aceitável aqui: precisa auditar).
        if (current?.id) {
          const { error: feeError } = await adminDb
            .from('lalamove_orders')
            .update({
              priority_fee: amountNum,
              priority_fee_currency: current.currency || 'BRL',
              priority_fee_updated_at: new Date().toISOString(),
            })
            .eq('id', current.id);
          // A Lalamove ja cobrou: erro puro faria o operador somar a taxa de novo.
          if (feeError) {
            logger.error('[lalamove-api] priority-fee aceita mas nao gravada:', feeError.message);
            result = { ...result, warning: 'Taxa aceita pela Lalamove, mas a gravacao local falhou.', db_sync: false };
            try {
              await gravarAlertaComDespacho(adminDb, {
                type: 'INTEGRATION_FAILURE',
                severity: 'CRITICAL',
                title: 'Taxa de prioridade cobrada sem reflexo no banco',
                message: `A Lalamove aceitou a taxa de R$ ${amountStr} no pedido ${pfOrderId}, mas o valor nao foi gravado: ${feeError.message}. Nao envie de novo; reconcilie manualmente.`,
                order_id: current.id,
                metadata: { lalamove_id: pfOrderId, priority_fee: amountNum, db_sync: false },
              });
            } catch (_) { /* o alerta e best-effort; o log acima e a garantia */ }
          }

          const { error: feeHistoryError } = await adminDb
            .from('lalamove_priority_fee_history')
            .insert({
              order_id: current.id,
              lalamove_order_id: pfOrderId,
              previous_fee: previous,
              new_fee: amountNum,
              currency: current.currency || 'BRL',
              reason,
              changed_by: changedBy,
            });
          if (feeHistoryError) {
            logger.error('[lalamove-api] priority-fee: historico nao gravado:', feeHistoryError.message);
          }
        }
        break;
      }

      // --- Driver ---
      case 'get-driver': {
        const dOrderId = (body.orderId as string | undefined) ?? null;
        const dDriverId = (body.driverId as string | undefined) ?? null;
        if (!dOrderId || !dDriverId) {
          return erro(req, 'orderId and driverId are required', 400);
        }
        // ERRATA: driverId is always string, never null. Only call when !== ""
        if (dDriverId === "") {
          return erro(req, 'driverId is empty — no driver assigned yet', 400);
        }
        result = await getDriver(dOrderId, dDriverId);
        break;
      }

      // --- Change Driver (Doc Section 6) ---
      case 'change-driver': {
        { const { error: re } = await requireRole(req, ['admin', 'manager', 'operator'], corsFor(req)); if (re) return re; }
        const cdOrderId = body.orderId as string;
        const cdDriverId = body.driverId as string;
        const cdReason = (body.reason as string) || '';
        if (!cdOrderId || !cdDriverId || !cdReason) {
          return erro(req, 'orderId, driverId and reason are required', 400);
        }
        if (!CHANGE_DRIVER_REASONS.includes(cdReason as typeof CHANGE_DRIVER_REASONS[number])) {
          return jsonResponse({
            error: 'Invalid reason',
            validReasons: CHANGE_DRIVER_REASONS,
          }, 400, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
        }
        // M-027: o UUID local e o status anterior precisam ser lidos ANTES do UPDATE abaixo,
        // que sobrescreve o status. Sem order_id o insert viola o NOT NULL e a troca de
        // motorista ficava sem historico.
        const { data: cdOrder } = await supabase
          .from('lalamove_orders')
          .select('id, status')
          .eq('lalamove_id', cdOrderId)
          .maybeSingle();
        result = await changeDriver(cdOrderId, cdDriverId, cdReason as typeof CHANGE_DRIVER_REASONS[number]);
        if (!result.error) {
          const { error: cdUpdateError } = await supabase
            .from('lalamove_orders')
            .update({
              driver_id: null,
              driver_name: null,
              driver_phone: null,
              driver_plate: null,
              status: 'ASSIGNING_DRIVER',
              updated_at: new Date().toISOString(),
            })
            .eq('lalamove_id', cdOrderId);
          // A troca ja valeu na Lalamove: sucesso parcial, para o operador nao repetir.
          if (cdUpdateError) {
            logger.error('[lalamove-api] change-driver: pedido nao atualizado:', cdUpdateError.message);
            result = { ...result, warning: 'Motorista trocado na Lalamove, mas a gravacao local falhou.', db_sync: false };
            try {
              await gravarAlertaComDespacho(supabase, {
                type: 'INTEGRATION_FAILURE',
                severity: 'CRITICAL',
                title: 'Troca de motorista sem reflexo no banco',
                message: `O motorista do pedido ${cdOrderId} foi trocado na Lalamove, mas o pedido local nao foi atualizado: ${cdUpdateError.message}. Reconcilie manualmente.`,
                order_id: cdOrder?.id ?? null,
                metadata: { lalamove_id: cdOrderId, db_sync: false },
              });
            } catch (_) { /* o alerta e best-effort; o log acima e a garantia */ }
          }
          if (cdOrder?.id) {
            const { error: cdHistoryError } = await supabase.from('lalamove_status_history').insert({
              order_id: cdOrder.id,
              status: 'DRIVER_CHANGED',
              old_status: cdOrder.status ?? null,
              change_reason: cdReason,
              metadata: { previous_driver_id: cdDriverId },
            });
            if (cdHistoryError) {
              logger.error('[lalamove-api] change-driver: historico nao gravado:', cdHistoryError.message);
            }
          } else {
            logger.warn('[lalamove-api] change-driver: pedido %s nao existe localmente; historico nao gravado', cdOrderId);
          }
        }
        break;
      }

      // --- Webhook ---
      case 'set-webhook': {
        { const { error: re } = await requireRole(req, ['admin'], corsFor(req)); if (re) return re; }
        const webhookUrl = body.url;
        result = await setWebhookUrl(webhookUrl);
        await registrarWebhookConfig(req, webhookUrl, result);
        break;
      }

      // --- Webhook self-test (smoke test assinado) ---
      // Assina um payload v3 com o LALAMOVE_API_SECRET real (a mesma formula
      // que a Lalamove usa: v3_Webhook_v1.5.pdf p.8) e entrega no proprio
      // webhook. Prova a cadeia inteira — assinatura, normalizacao v3,
      // contrato e processamento — sem criar pedido pago nem despachar
      // motorista. O segredo nunca sai da edge.
      //
      // TRAVA DE SEGURANCA: so aceita orderId com o prefixo de teste, entao
      // nao e possivel forjar evento de pedido real por aqui.
      case 'webhook-selftest': {
        const SELFTEST_PREFIX = 'E2E-SELFTEST-';
        const orderId = typeof body.orderId === 'string' ? body.orderId : '';
        if (!orderId.startsWith(SELFTEST_PREFIX)) {
          return erro(req, `orderId deve comecar com ${SELFTEST_PREFIX}`, 400);
        }
        const eventType = typeof body.eventType === 'string' ? body.eventType : 'ORDER_STATUS_CHANGED';
        const status = typeof body.status === 'string' ? body.status : 'ON_GOING';
        const nowIso = new Date().toISOString();

        const data: Record<string, unknown> = eventType === 'DRIVER_ASSIGNED'
          ? {
              driver: {
                driverId: `${SELFTEST_PREFIX}DRIVER`,
                phone: '+5541999999999',
                name: 'Motorista de Teste (self-test)',
                photo: '',
                plateNumber: 'TST0A00',
              },
              location: { lat: -25.4284, lng: -49.2733 },
              order: { orderId },
              updatedAt: nowIso,
            }
          : { order: { orderId, status, previousStatus: '', market: 'BR CWB' }, updatedAt: nowIso };

        const webhookPath = '/functions/v1/lalamove-webhook';
        const timestamp = Math.floor(Date.now() / 1000);
        const signature = await generateSignature(
          LALAMOVE_API_SECRET!, 'POST', webhookPath, timestamp, bodyForSignature(data),
        );

        const payload = {
          apiKey: LALAMOVE_API_KEY,
          timestamp,
          signature,
          eventId: crypto.randomUUID(),
          eventType,
          eventVersion: 'v3',
          data,
        };

        const whRes = await fetch(`${SUPABASE_URL}${webhookPath}`, {
          signal: AbortSignal.timeout(TIMEOUT_CURTO_MS),
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const whBody = await whRes.text();
        result = {
          data: {
            delivered: whRes.ok,
            webhookStatus: whRes.status,
            webhookResponse: whBody.substring(0, 500),
            eventType,
            orderId,
          },
          status: whRes.status,
        };
        break;
      }

      // --- Sync ---
      case 'sync': {
        const syncResult = await syncActiveOrders(supabase);
        result = { data: syncResult, status: 200 };
        break;
      }

      default:
        return jsonResponse({ 
          error: 'Invalid action',
          availableActions: [
            'cities',
            'user-info', 'city-info',
            'quotation',
            'order', 'get-order', 'fetch-order', 'fetch-orders-bulk', 'edit-order', 'cancel',
            'priority-fee',
            'get-driver', 'change-driver',
            'set-webhook', 'webhook-selftest',
            'sync',
          ]
        }, 400, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
    }

    // 204 e "null body status" no WHATWG: `new Response(corpo, { status: 204 })`
    // lanca TypeError. O DELETE da Lalamove (cancel, change-driver) responde 204
    // e o pedido JA foi cancelado nesse ponto - antes o erro virava 500 e o
    // front dizia que o cancelamento falhou. O corpo `{data:{success:true}}`
    // existe e o lalamove-gateway/ o front esperam JSON, entao sai como 200.
    // Quem nao e servico e nao e gerente recebe o telefone mascarado, igual as telas:
    // a borda nao devolve numero inteiro para operador nem para viewer.
    if (ACOES_COM_TELEFONE.has(action) && !chamadorServico && (await requireRole(req, ['manager'], corsFor(req))).error) {
      result = { ...result, data: ocultarTelefones(result.data) };
    }
    return jsonResponse(result, statusDaBorda(result.status), { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));

  } catch (error) {
    logger.error('Lalamove API error:', error);
    return erro(req, 'Internal server error', 500);
  } finally {
    // Nao deixa a correlacao de uma requisicao vazar para a proxima (item 804).
    requestIdDaRequisicao = undefined;
  }
});
