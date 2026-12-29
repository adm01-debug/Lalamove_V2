import { decideTransition, mapLalamoveStatus } from "../_shared/orderStatus.ts";
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { logger } from "../_shared/logger.ts";
import { comRequestId } from '../_shared/logger.ts';
import { requestIdFrom } from '../_shared/request-id.ts';
import { jsonResponse, resolveContractVersion, parseJsonBody, validateContract, errorResponse, buildErrorBody, errorCodeForStatus, type ContractFieldError } from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { validateHmacSignature, validateLalamoveV3Signature, classifySignatureFailure } from "./security.ts";
import { apiKeyConfere, apiKeyEsperada } from "./apiKey.ts";
import { AGGREGATE_WINDOW_MS, buildAggregatePayload, previousWindowStart, windowStart } from "./signatureAggregate.ts";
import { normalizeLalamoveV3Payload } from "../_shared/lalamove/webhook-payload.ts";
import { dadosMotoristaDoEvento, veiculoDoEvento } from './assignedDriver.ts';
// Etapa 186: rate limit, IP confiavel e idempotencia eram privados aqui e
// nenhum teste os alcancava. Agora vivem em replay.ts (mesmo comportamento).
import {
  RATE_LIMIT_BLOCK_DURATION_MS,
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  checkRateLimit as checkRateLimitShared,
  computeIdempotencyKey,
  isIpTrusted as isIpTrustedShared,
  type RateLimitState,
} from "./replay.ts";
import { applyOrderStatusUpdate } from "./orderStatusUpdate.ts";
import { exigirGravacao, exigirLeitura, marcarProcessado, reenvioSuperado, registrarFalha } from "./gravacao.ts";
import { enfileirarNotificacao, descreverResultadoDaFila } from "./notificationQueue.ts";
import { diffOrderEdit, type StoredStop } from "./editSummary.ts";
import { normalizePhone } from "../_shared/phone.ts";
import { corsFor } from "../_shared/cors.ts";
import { TIMEOUT_MEDIO_MS } from "../_shared/httpTimeout.ts";
import { notifyDriver } from "../_shared/messaging/notify-driver.ts";
import { shouldSendNextStop } from "../_shared/messaging/auto-notices.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { driverAutoEvaluationEnabled, type FeatureFlagReader } from "./featureFlag.ts";

// ── Types ──
interface WebhookRecord { id: string }
interface OrderIdRecord { id: string }
interface OrderStatusRecord { status: string }
interface OrderDriverRecord { driver_id: string | null; customer_name?: string }
interface DriverRecord { id: string; name: string; risk_score: number; risk_level: string; total_deliveries: number; status: string; phone?: string | null; vehicle_type?: string | null; vehicle_plate?: string | null; photo_url?: string | null }
interface DriverStatsRecord { completed_deliveries: number; total_deliveries: number }
interface TrackingRecord { id: string; driver_id: string }
interface AlertRecord { id: string }

// ── Rate Limiting ──

const rateLimitStore = new Map<string, RateLimitState>();

function checkRateLimit(clientIp: string) {
  return checkRateLimitShared(rateLimitStore, clientIp);
}

/**
 * Observacao, nao bloqueio (etapa 294): o resultado so alimenta o warn de
 * origem inesperada. `docs/API_CONTRACTS.md` dizia "gate de IP", o que dava a
 * entender uma barreira que nao existe — quem autentica o aviso e a assinatura
 * HMAC. Os testes de `replay.test.ts` cobrem a funcao pura.
 */
function isIpTrusted(ip: string): boolean {
  return isIpTrustedShared(ip, Deno.env.get("LALAMOVE_TRUSTED_IPS"));
}

let requestCount = 0;
function cleanupRateLimitStore() {
  requestCount++;
  if (requestCount % 100 === 0) {
    const now = Date.now();
    for (const [ip, record] of rateLimitStore.entries()) {
      if ((now - record.windowStart) > 600000 && (!record.blocked || (record.blockedUntil && now >= record.blockedUntil))) {
        rateLimitStore.delete(ip);
      }
    }
  }
}

// ── Status Mapping ──
// Etapa 060 (C-016): a tabela e a guarda de transicao vivem em
// _shared/orderStatus.ts, porque lalamove-api e o webhook precisam da mesma
// regra. DELIVERING entrou no mapa (antes caia no fallback 'ON_GOING').

// ── Replay Protection ──
// AI-B20: a janela de 5 min recusava retentativa legitima da Lalamove e a
// assinatura e desativada depois de 10 falhas. A janela agora tem dois niveis:
// ate 24 h o evento e aceito quando o `eventId` (que a assinatura v3 cobre) e
// inedito; acima disso, recusa.
export const WEBHOOK_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 horas
export const WEBHOOK_FUTURE_TOLERANCE_MS = 5 * 60 * 1000; // relogio adiantado

export function validateTimestampFreshness(timestamp: string | null | undefined): { valid: boolean; reason?: string } {
  // Etapa 049: sem timestamp nao ha como provar que o corpo e desta janela, e o
  // replay caia fora do gate. Passa a recusar.
  if (!timestamp) return { valid: false, reason: 'Missing timestamp' };
  const parsed = new Date(timestamp).getTime();
  if (Number.isNaN(parsed)) return { valid: false, reason: 'Invalid timestamp format' };
  const age = Date.now() - parsed;
  if (age > WEBHOOK_MAX_AGE_MS) return { valid: false, reason: `Timestamp too old (${Math.round(age / 1000)}s)` };
  if (age < -WEBHOOK_FUTURE_TOLERANCE_MS) return { valid: false, reason: `Timestamp in the future (${Math.round(-age / 1000)}s)` };
  return { valid: true, reason: 'Timestamp fresh' };
}

/**
 * AI-B20: identidade do evento que a assinatura v3 cobre — `eventId` no topo do
 * payload (_shared/lalamove/webhook-payload.ts preserva o campo). `null` quando a entrega nao tem
 * `eventId`; nesse caso quem deduplica e o `idempotency_key` do corpo.
 */
export function eventIdentity(
  preParsed: unknown,
  payload: { eventId?: unknown },
): string | null {
  const topo = (preParsed as { eventId?: unknown } | null)?.eventId;
  const id = typeof topo === 'string' ? topo.trim() : (typeof payload.eventId === 'string' ? payload.eventId.trim() : '');
  return id.length > 0 ? id : null;
}

/**
 * AI-B20: retentativa antiga de um evento que **nao** foi processado (a edge
 * caiu entre gravar e concluir) nao e replay — e a propria Lalamove tentando de
 * novo. Devolve a linha para reaproveitar em vez de criar uma segunda.
 */
export function isLegacyRetry(row: { processed?: boolean | null; error_message?: string | null } | null): boolean {
  if (!row) return false;
  return row.processed === false && !row.error_message;
}

/**
 * QA-186: a decisao de entrega repetida, separada da consulta ao banco para ser
 * testavel. A mesma entrega duas vezes tem UM efeito: a primeira processa, a
 * segunda cai em `duplicate`. Uma linha que ficou pela metade (`isLegacyRetry`)
 * e reprocessada, nunca descartada como replay.
 */
export type DeliveryDecision = "new" | "legacy-retry" | "duplicate";

export function decideDelivery(
  row: { processed?: boolean | null; error_message?: string | null } | null,
): DeliveryDecision {
  if (!row) return "new";
  return isLegacyRetry(row) ? "legacy-retry" : "duplicate";
}

/**
 * AI-B20: chave de deduplicacao gravada em `webhook_events.idempotency_key`.
 * Com `eventId`, a retentativa da Lalamove cai na mesma chave mesmo com
 * `timestamp` novo; sem `eventId`, sobra o hash do corpo.
 */
export function dedupeKey(eventId: string | null, rawBody: string): Promise<string> | string {
  return eventId ? `event:${eventId}` : computeIdempotencyKey(rawBody);
}

// ── Idempotency Key ──
// Compute a stable dedup key from body content to detect duplicate webhook deliveries.

/**
 * Etapa 050: grava a recusa anonima AGREGADA na janela anterior.
 *
 * A linha e uma so por (event_type, janela): a primeira recusa da janela faz
 * INSERT e o trigger de alerta dispara na hora; as seguintes fazem UPDATE na
 * mesma linha. Sem retencao nova, o volume cai de "1 linha por bot" para
 * "1 linha por evento por hora".
 *
 * Falha de banco aqui NAO derruba o webhook: a resposta ao remetente e
 * 401 de qualquer forma e o motivo ja foi logado.
 */
async function recordRejectedSignature(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, "public", any>,
  rejection: { eventType: string; reason: string; body: string; signature: string | null },
): Promise<void> {
  const now = Date.now();
  const current = windowStart(now, AGGREGATE_WINDOW_MS);
  const previous = previousWindowStart(now, AGGREGATE_WINDOW_MS);

  try {
    // A janela pode ter virado entre a leitura e a escrita; tentamos até 2x.
    for (let attempt = 0; attempt < 2; attempt++) {
      const { data: existing, error: readError } = await supabase
        .from('webhook_events')
        .select('event_type, raw_payload, error_message, processed')
        .eq('event_type', rejection.eventType)
        .eq('raw_payload->>window_start', previous)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (readError) {
        logger.error('[Webhook] falha ao ler agregado de recusas', readError);
        return;
      }

      const payload = buildAggregatePayload(
        existing
          ? { ...(existing as { event_type: string; raw_payload: Record<string, unknown>; error_message: string | null; processed: boolean }) }
          : null,
        rejection,
      );

      if (!existing) {
        const { error: insertError } = await supabase.from('webhook_events').insert({
          ...payload,
          raw_payload: { ...payload.raw_payload, window_start: current },
        });
        if (!insertError) return;
        logger.error('[Webhook] falha ao inserir agregado de recusas', insertError);
        return;
      }

      const { error: updateError } = await supabase
        .from('webhook_events')
        .update({ raw_payload: payload.raw_payload, error_message: payload.error_message })
        .eq('event_type', rejection.eventType)
        .eq('raw_payload->>window_start', previous);
      if (!updateError) return;
      logger.error('[Webhook] falha ao atualizar agregado de recusas', updateError);
      return;
    }
  } catch (err) {
    logger.error('[Webhook] erro inesperado ao agregar recusas', err);
  }
}

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao: antes cada status daqui saia como `{ error: "texto" }`.
 * Os headers (CORS, rate limit, Retry-After) continuam sendo os de cada chamada.
 */
function erro(
  req: Request,
  message: string,
  status: number,
  headers: Record<string, string>,
  fields: ContractFieldError[] = [],
): Response {
  const version = resolveContractVersion(req);
  return jsonResponse(buildErrorBody(errorCodeForStatus(status), message, fields, version), status, headers, version);
}

serve((req) => {
  const requestId = requestIdFrom(req);
  return comRequestId(requestId, async () => {
  const contractRes = contractSchemaResponse(req, "lalamove-webhook");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }
  
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  
  // IP fora das faixas conhecidas NAO bloqueia mais: a Lalamove nao publica
  // os ranges de saida do mercado BR e o gate de 403 derrubava o handshake de
  // registro da URL (PATCH /v3/webhook => ERR_INVALID_RESPONSE) e todas as
  // entregas reais. A autenticidade e garantida pela assinatura HMAC do corpo.
  if (!isIpTrusted(clientIp)) {
    logger.warn(`[Webhook] IP fora das faixas conhecidas: ${clientIp} — seguindo (autenticacao via assinatura)`);
  }
  
  cleanupRateLimitStore();
  const rateLimit = checkRateLimit(clientIp);
  const rateLimitHeaders = {
    ...corsFor(req),
    "X-RateLimit-Limit": RATE_LIMIT_MAX_REQUESTS.toString(),
    "X-RateLimit-Remaining": rateLimit.remaining.toString(),
    "X-RateLimit-Reset": rateLimit.resetIn.toString(),
  };
  
  if (!rateLimit.allowed) {
    return erro(req, "Rate limit exceeded", 429, { ...rateLimitHeaders, 'Content-Type': 'application/json', "Retry-After": rateLimit.resetIn.toString() });
  }

  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const rawBody = await req.text();

    // Handshake de registro: a Lalamove valida a URL exigindo 200 para uma
    // requisicao SEM corpo ("send 200 even when Lalamove doesn't send anything
    // in the body" — v3_Webhook_v1.5.pdf, p.7). Sem isso o PATCH /v3/webhook
    // falha com ERR_INVALID_RESPONSE e nenhuma URL pode ser registrada.
    if (!rawBody.trim()) {
      logger.log(`[Webhook] Handshake/ping sem corpo — respondendo 200`);
      return jsonResponse({ ok: true }, 200, { ...rateLimitHeaders, 'Content-Type': 'application/json' }, resolveContractVersion(req));
    }

    // HMAC validation.
    // Formato real da Lalamove v3: a assinatura vem NO CORPO (campos
    // timestamp/signature/data), raw = `${timestamp}\r\nPOST\r\n${path}\r\n\r\n` +
    // JSON.stringify(data) — fonte: v3_Webhook_v1.5.pdf p.8 + sample oficial.
    // O esquema por header x-lalamove-signature e mantido como fallback para
    // tooling interno/testes existentes.
    const lalamoveSecret = Deno.env.get("LALAMOVE_API_SECRET");
    const signature = req.headers.get("x-lalamove-signature") || req.headers.get("X-Lalamove-Signature");
    let preParsed: Record<string, unknown> | null = null;
    try { preParsed = JSON.parse(rawBody); } catch { preParsed = null; }
    // Item 181: a Lalamove manda `apiKey` no topo do payload - e a chave com que
    // a conta assina. Com a chave configurada, chave de outra conta e recusada
    // antes da HMAC (secret real: `supabase secrets set LALAMOVE_API_KEY=...`).
    const chaveRecebida = (preParsed && typeof preParsed === 'object')
      ? (preParsed as Record<string, unknown>).apiKey
      : undefined;
    if (!apiKeyConfere(chaveRecebida, apiKeyEsperada())) {
      logger.warn("[Webhook] apiKey do payload nao e a chave da conta - recusado");
      await recordRejectedSignature(supabase, {
        eventType: classifySignatureFailure(true),
        reason: "apiKey de outra conta",
        body: rawBody,
        signature,
      });
      return erro(req, "Invalid apiKey", 401, { ...corsFor(req), 'Content-Type': 'application/json' });
    }
    // Etapa 048: o proxy llm-wh repassa a requisicao, mas a assinatura v3 foi calculada
    // com o caminho registrado na Lalamove (o do proxy). Ele manda esse caminho em
    // `x-original-path`; so entra na lista se estiver na allowlist — assim um caller
    // externo nao injeta path arbitrario no texto assinado.
    const originalPath = req.headers.get('x-original-path');
    const allowedProxyPaths = ['/functions/v1/llm-wh'];
    const extraPaths = originalPath && allowedProxyPaths.includes(originalPath) ? [originalPath] : [];
    const webhookPaths = ['/functions/v1/lalamove-webhook', new URL(req.url).pathname, ...extraPaths];
    const hmacResult = (preParsed && typeof preParsed === 'object' && 'signature' in preParsed)
      ? await validateLalamoveV3Signature(
          preParsed as { timestamp?: unknown; signature?: unknown; data?: unknown },
          webhookPaths, lalamoveSecret || '')
      : await validateHmacSignature(rawBody, signature, lalamoveSecret || '');
    
    if (!hmacResult.valid) {
      logger.warn(`[Webhook] HMAC validation failed: ${hmacResult.reason}`);
      // Probe sem assinatura fica auditado como SIGNATURE_MISSING: o trigger
      // notify_webhook_security_event() so alerta SIGNATURE_INVALID/REPLAY_REJECTED,
      // entao varredura externa para de poluir o painel de alertas criticos.
      const hasAnySignature = Boolean(signature)
        || Boolean(preParsed && typeof preParsed === 'object' && 'signature' in preParsed);
      // Etapa 050: uma linha POR JANELA, nao por tentativa. O detalhe de cada
      // recusa ja esta no logger.warn acima; gravar por request deixava
      // qualquer um inflar a tabela sem ter provado nada.
      await recordRejectedSignature(supabase, {
        eventType: classifySignatureFailure(hasAnySignature),
        reason: hmacResult.reason ?? 'assinatura invalida',
        body: rawBody,
        signature,
      });
      return erro(req, 'Invalid signature', 401, { ...corsFor(req), 'Content-Type': 'application/json' });
    }
    
    // Normalizacao v3 -> contrato interno: a Lalamove envia eventType +
    // data.order.orderId (payloads oficiais: v3_Webhook_v1.5.pdf p.14/18/22/24/26);
    // o contrato interno espera event + orderId no topo. Sem isso todo evento
    // real cairia como UNKNOWN (ou 422 no contrato) sem atualizar o pedido.
    const contractRawBody = normalizeLalamoveV3Payload(preParsed, rawBody);

    const contractVersion = resolveContractVersion(req);
    trackContractUsage("lalamove-webhook", contractVersion);
    const parsedBody = await parseJsonBody(
      new Request(req.url, { method: "POST", body: contractRawBody }),
      contractVersion,
    );
    if (!parsedBody.ok) {
      logger.error(`[Webhook] Invalid JSON body`);
      return errorResponse(parsedBody, corsFor(req));
    }

    const webhookSchema = (getSchema("lalamove-webhook", contractVersion) as z.ZodObject<z.ZodRawShape>).passthrough();
    const contract = validateContract(webhookSchema, parsedBody.value, contractVersion);
    if (!contract.ok) {
      logger.error(`[Webhook] Invalid payload:`, contract.body.error.fields);
      return errorResponse(contract, corsFor(req));
    }

    const payload = contract.data as {
      event?: string;
      eventId?: string;
      orderId?: string | null;
      timestamp?: string | null;
      status?: string;
      reason?: string;
      data?: Record<string, unknown> & { status?: string; stopIndex?: number; reason?: string };
    };
    logger.log(`[Webhook] Received: ${payload.event} (HMAC: ${hmacResult.reason})`);
    
    const eventType: string = payload.event?.toUpperCase() || 'UNKNOWN';
    const lalamoveOrderId: string | null = payload.orderId || null;

    // Replay protection: reject payloads whose timestamp is stale or futuristic.
    // Etapa 049: o campo que decide o efeito colateral (eventType) fica FORA do
    // bloco `data`, portanto fora da assinatura HMAC (security.ts:56-59 assina
    // `${ts}\r\nPOST\r\n${path}\r\n\r\n${JSON.stringify(data)}`). Quem tenha
    // visto uma chamada legitima podia reenviar o mesmo `data` com outro
    // `eventType` (ex.: ORDER_CANCELLED) e a assinatura continuava valendo. O
    // que fecha isso e o frescor OBRIGATORIO sobre o `timestamp` do topo — o
    // unico campo temporal que a Lalamove assina (esta no texto da sig). Uma
    // copia capturada envelhece e passa a receber 409 (REPLAY_REJECTED).
    const topoTimestamp = (preParsed as { timestamp?: unknown } | null)?.timestamp;
    const freshnessSource = typeof topoTimestamp === 'number'
      ? new Date(topoTimestamp * 1000).toISOString() // epoch em SEGUNDOS
      : typeof topoTimestamp === 'string'
        ? topoTimestamp
        : payload.timestamp;
    const freshness = validateTimestampFreshness(freshnessSource);
    if (!freshness.valid) {
      logger.warn(`[Webhook] Rejected replay: ${freshness.reason}`);
      registrarFalha('auditoria de replay', await supabase.from('webhook_events').insert({
        event_type: 'REPLAY_REJECTED',
        lalamove_order_id: lalamoveOrderId,
        raw_payload: { event: eventType, timestamp: freshnessSource ?? null, reason: freshness.reason },
        processed: true,
        error_message: freshness.reason,
      }));
      // O `reason` do frescor nao se perde: vai em `fields` do envelope.
      return erro(req, 'Stale webhook payload', 409, { ...rateLimitHeaders, 'Content-Type': 'application/json' }, [
        { field: 'reason', message: String(freshness.reason ?? ''), code: 'detail' },
      ]);
    }

    // Idempotency: dedup by content hash. If the same payload was already stored
    // and processed, return early to avoid duplicate side effects.
    // AI-B20: quando a entrega traz `eventId` (coberto pela assinatura v3, e o
    // mesmo em toda retentativa), ele e a identidade do evento. O hash do corpo
    // nao serve para isso: a Lalamove reenvia o mesmo `eventId` com `timestamp`
    // novo, entao o hash muda e a retentativa passaria como evento novo. A chave
    // continua sendo a coluna indexada `idempotency_key`.
    const eventId = eventIdentity(preParsed, payload);
    const idempotencyKey = await dedupeKey(eventId, rawBody);
    const { data: anterior } = await supabase
      .from('webhook_events')
      .select('id, processed, error_message, received_at')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();
    // AI-B20: retentativa de evento que NAO terminou (a edge caiu entre gravar e
    // concluir) e reprocessada em vez de virar replay.
    const decisao = decideDelivery(anterior as { processed?: boolean | null; error_message?: string | null } | null);
    const legacyRetry = decisao === "legacy-retry" ? (anterior as { id: unknown; received_at?: string }) : null;
    const duplicate = decisao === "duplicate" ? (anterior as { id: unknown; processed?: boolean | null } | null) : null;
    if (legacyRetry) {
      logger.log(`[Webhook] Legacy retry reprocessado (eventId=${eventId}, webhookId=${String(legacyRetry.id)})`);
      registrarFalha('payload do reenvio', await supabase
        .from('webhook_events')
        .update({ raw_payload: payload })
        .eq('id', legacyRetry.id));
    }
    if (duplicate) {
      logger.log(`[Webhook] Duplicate delivery ignored (idempotency_key=${idempotencyKey.substring(0, 12)}…, eventId=${eventId ?? '-'})`);
      registrarFalha('auditoria de duplicata', await supabase.from('webhook_events').insert({
        event_type: 'DUPLICATE_IGNORED',
        lalamove_order_id: lalamoveOrderId,
        raw_payload: { event: eventType, originalWebhookId: (duplicate as WebhookRecord).id, idempotencyPrefix: idempotencyKey.substring(0, 16) },
        processed: true,
      }));
      return jsonResponse({ success: true, duplicate: true, webhookId: (duplicate as WebhookRecord).id }, 200, { ...rateLimitHeaders, 'Content-Type': 'application/json' }, resolveContractVersion(req));
    }

    // Store webhook event
    // AI-B20: retentativa de evento que ficou pela metade reusa a linha ja
    // gravada (a UNIQUE de idempotency_key recusaria um INSERT novo).
    let webhookId: string;
    if (legacyRetry) {
      webhookId = String(legacyRetry.id);
    } else {
      const { data: webhook, error } = await supabase
        .from('webhook_events')
        .insert({
          event_type: eventType,
          lalamove_order_id: lalamoveOrderId,
          raw_payload: payload,
          processed: false,
          idempotency_key: idempotencyKey,
        })
        .select('id')
        .single();
      
      if (error) throw error;
      webhookId = (webhook as WebhookRecord).id;
    }

    if (legacyRetry && await reenvioSuperado(supabase, eventType, lalamoveOrderId, legacyRetry.received_at)) {
      logger.error(`[Webhook] Reenvio atrasado de ${eventType} ignorado: evento posterior ja processado (webhookId=${webhookId})`);
      await marcarProcessado(supabase, webhookId);
      return jsonResponse({ success: true, webhookId, eventType }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
    }
    
    // ── Helpers ──
    async function getOrderUuid(lalamoveId: string): Promise<string | null> {
      const { data, error } = await supabase
        .from('lalamove_orders').select('id').eq('lalamove_id', lalamoveId).maybeSingle();
      exigirLeitura(`pedido ${lalamoveId}`, { error }, eventType);
      return data ? (data as OrderIdRecord).id : null;
    }

    // Etapa 130: eventos que NAO mudam estado (POD, codigo de entrega, edicao,
    // troca de preco, pedido substituido) registravam status fixo no historico
    // ('ON_GOING' na maioria, 'PICKED_UP'/'FAILED' no POD), criando transicao que
    // nunca aconteceu — a tela marcava "fora de ordem" num pedido saudavel. Aqui o
    // status gravado e o status REAL do pedido: o evento fica na trilha de auditoria
    // sem alegar mudanca de estado.
    async function statusAtualDoPedido(lalamoveId: string): Promise<string | null> {
      const { data } = await supabase
        .from('lalamove_orders').select('status').eq('lalamove_id', lalamoveId).maybeSingle();
      return data ? ((data as OrderStatusRecord).status ?? null) : null;
    }
    
    // Etapa 242: acha a parada dona de uma prova (POD/POP). Sem `stopIndex` numerico
    // tenta pelo `stopId` que a Lalamove manda no payload -- nunca cai para "todas as
    // paradas do pedido". Devolve null quando nao ha exatamente uma parada.
    async function resolveStopRow(
      orderUuid: string,
      stopIndex: number | null,
      stopId: string | undefined,
    ): Promise<{ id: string; stop_index: number | null } | null> {
      const alvo = supabase.from('lalamove_stops').select('id, stop_index').eq('order_id', orderUuid);
      const filtro = stopIndex !== null
        ? alvo.eq('stop_index', stopIndex)
        : (stopId ? alvo.eq('stop_id', stopId) : null);
      if (!filtro) return null;
      const { data, error } = await filtro.maybeSingle();
      exigirLeitura(`parada do pedido ${orderUuid}`, { error }, eventType);
      if (error) {
        logger.error(`[Webhook] Falha ao localizar parada do pedido ${orderUuid}: ${error.message}`);
        return null;
      }
      return (data as { id: string; stop_index: number | null } | null) ?? null;
    }

    // Etapa 068: a v3 entrega tudo como ORDER_STATUS_CHANGED com o status dentro de
    // data.order.status, entao os cases especificos (ORDER_PICKED_UP/COMPLETED/
    // CANCELLED) eram codigo morto para o trafego real. Os efeitos colaterais viram
    // funcoes locais chamadas pelos dois caminhos, sem duplicar regra.
    async function efeitoPickedUp(orderUuid: string, payload: any) {
      const stopIndex = payload.data?.stopIndex || 0;
      registrarFalha('conclusao da parada', await supabase.from('lalamove_stops')
        .update({ completed_at: new Date().toISOString() }).eq('order_id', orderUuid).eq('stop_index', stopIndex));

      // M5 (etapa 96): pos-coleta com endereco/recebedor/janela de entrega.
      const { data: pickedOrder } = await supabase.from('lalamove_orders')
        .select('driver_id').eq('id', orderUuid).maybeSingle();
      const pickedDriverId = (pickedOrder as OrderDriverRecord | null)?.driver_id;
      await notifyDriverEvent('ORDER_PICKED_UP', pickedDriverId, orderUuid);

      // M6 (etapa 106): multi-parada - concluiu uma parada e sobra outra,
      // o motorista recebe o endereco/contato da proxima. `seq` guarda o
      // indice da parada concluida para o ledger nao tratar a segunda
      // mensagem como repeticao da primeira.
      if (pickedDriverId && await shouldSendNextStop(supabase, orderUuid)) {
        await notifyDriverEvent('DRIVER_STOP_COMPLETED', pickedDriverId, orderUuid, undefined, stopIndex + 1);
      }
    }

    // O contador do motorista so sobe na transicao real: o mesmo pedido pode
    // receber COMPLETED mais de uma vez (eventos repetidos passam pela dedup por
    // hash so quando o corpo e identico).
    async function efeitoCompleted(orderUuid: string, lalamoveOrderId: string, oldStatus: string | null) {
      const { data: order } = await supabase.from('lalamove_orders').select('driver_id').eq('id', orderUuid).single();
      const orderData = order as OrderDriverRecord | null;

      if (orderData?.driver_id && oldStatus !== 'COMPLETED') {
        const { data: driver } = await supabase.from('drivers').select('completed_deliveries, total_deliveries').eq('id', orderData.driver_id).single();
        const driverStats = driver as DriverStatsRecord | null;

        if (driverStats) {
          registrarFalha('contador de entregas do motorista', await supabase.from('drivers').update({
            completed_deliveries: (driverStats.completed_deliveries || 0) + 1,
            total_deliveries: (driverStats.total_deliveries || 0) + 1,
            last_active_at: new Date().toISOString(),
          }).eq('id', orderData.driver_id));
        }
      }
      logger.log(`[Webhook] Order ${lalamoveOrderId} completed`);
      // M12 (etapa 96): encerramento com agradecimento - fecha o ciclo do
      // aviso automatico. Repetido nao e problema: o ledger deduplica por seq.
      await notifyDriverEvent('ORDER_COMPLETED', orderData?.driver_id, orderUuid);
    }

    async function efeitoCancelled(orderUuid: string, lalamoveOrderId: string, payload: any) {
      const reason = payload.data?.reason || payload.reason || 'Cancelado via Lalamove';

      const { data: order } = await supabase.from('lalamove_orders').select('customer_name, driver_id').eq('id', orderUuid).single();
      const orderData = order as OrderDriverRecord | null;

      await sendNotification('ORDER_CANCELLED', 'Pedido Cancelado',
        `Pedido ${lalamoveOrderId} para ${orderData?.customer_name || 'cliente'} cancelado. Motivo: ${reason}`,
        'WARNING', orderData?.driver_id || undefined, orderUuid);

      // M8 (etapas 96 e Z3): o aviso que impede o motorista de seguir para
      // uma coleta cancelada. A rota do banco manda SMS primeiro.
      await notifyDriverEvent('ORDER_CANCELLED', orderData?.driver_id, orderUuid);

      logger.log(`[Webhook] Order ${lalamoveOrderId} cancelled: ${reason}`);
    }

    /** Etapa 093: corpo em `orderStatusUpdate.ts`, onde tem teste sem rede. */
    const updateOrderStatus = (orderUuid: string, newStatus: string, metadata?: Record<string, unknown>) =>
      applyOrderStatusUpdate({ supabase, logger, eventType }, orderUuid, newStatus, metadata);

    /**
     * Etapa 96 do plano de mensageria: aviso ao motorista pelo motor do Bloco 7.
     * `notifyDriver` devolve resultado em vez de lancar; o try/catch cobre o
     * resto para que uma falha de mensagem nunca derrube o processamento do
     * pedido.
     */
    async function notifyDriverEvent(
      event: string,
      driverId?: string | null,
      orderId?: string | null,
      variables?: Record<string, string | number | null | undefined>,
      seq?: number,
      templateKey?: string,
    ) {
      if (!driverId) return;
      try {
        const result = await notifyDriver(supabase, {
          event,
          driverId,
          orderId: orderId ?? null,
          variables,
          ...(seq === undefined ? {} : { seq }),
          ...(templateKey === undefined ? {} : { templateKey }),
        });
        logger.log(`[Webhook] Aviso ${event} ao motorista: ${result.outcome}${result.reason ? ` (${result.reason})` : ''}${result.channel ? ` via ${result.channel}` : ''}`);
      } catch (error) {
        logger.error(`[Webhook] Aviso ${event} ao motorista falhou:`, error);
      }
    }

    async function sendNotification(
      type: string, title: string, message: string, severity: string, driverId?: string, orderId?: string,
      recipients?: Array<{ role: string; channel: string; to: string }>,
    ) {
      const { data: alert, error: alertError } = await supabase
        .from('alerts')
        .insert({ type, severity, title, message, driver_id: driverId || null, order_id: orderId || null })
        .select('id')
        .single();
      if (alertError) logger.error(`[Webhook] alerts insert failed (${type}):`, alertError.message);
      
      if (alert) {
        // AI-B19/DT-06: a notificacao sai pela fila (process-job-queue, 1 min),
        // nao por fetch sincrono. `send-notification` lento segurava a resposta
        // do webhook — e a Lalamove trata demora como falha e desativa a URL.
        try {
          const enfileirado = await enfileirarNotificacao(supabase, {
            alertId: (alert as AlertRecord).id,
            type, severity, title, message,
            driverId: driverId ?? null, orderId: orderId ?? null,
            recipients,
            event: eventType,
          });
          logger.log(`[Webhook] Notificacao ${type} ${descreverResultadoDaFila(enfileirado)}`);
        } catch (e) {
          logger.error('[Webhook] Notification dispatch failed:', e);
        }
      }
    }
    
    // ── Process Events ──
    switch (eventType) {
      case 'DRIVER_ASSIGNED':
      case 'DRIVER_CHANGED': {
        const driverData = payload.data || {};
        const lalamoveDriverId = driverData.driverId || driverData.driver_id;
        logger.log(`[Webhook] Processing ${eventType} for driver: ${lalamoveDriverId}, order: ${lalamoveOrderId}`);
        
        if (lalamoveDriverId) {
          const orderUuid = lalamoveOrderId ? await getOrderUuid(lalamoveOrderId) : null;
          // Item 552: o tipo de veiculo vem do pedido local (service_type/vehicle_type),
          // nao de um 'MOTORCYCLE' fixo; placa e foto vem do proprio evento.
          let pedidoVeiculo: { service_type?: unknown; vehicle_type?: unknown } | null = null;
          if (orderUuid) {
            const { data: pedidoRow } = await supabase
              .from('lalamove_orders')
              .select('service_type, vehicle_type')
              .eq('id', orderUuid)
              .maybeSingle();
            pedidoVeiculo = (pedidoRow as { service_type?: unknown; vehicle_type?: unknown }) ?? null;
          }
          const dadosMotorista = dadosMotoristaDoEvento(driverData as Record<string, unknown>, pedidoVeiculo);

          const { data: existing } = await supabase
            .from('drivers')
            .select('id, name, phone, risk_score, risk_level, total_deliveries, status, vehicle_type, vehicle_plate, photo_url')
            .eq('lalamove_id', lalamoveDriverId)
            .maybeSingle();
          
          let driverId: string;
          let isNewDriver = false;
          
          // Etapa 99 do plano de mensageria: o telefone do motorista so serve
          // para mandar WhatsApp se for E.164. A v3 manda cru (`+852...`,
          // `(41) 99999-8888`) e o motorista antigo nunca era atualizado — o
          // numero ficava o do primeiro cadastro. Normaliza antes de gravar e
          // completa o telefone que faltava em quem ja existia.
          const normalizedDriverPhone = normalizePhone(driverData.driverPhone);
          if (!normalizedDriverPhone && driverData.driverPhone) {
            logger.log(`[Webhook] Telefone de motorista inutilizavel descartado: ${String(driverData.driverPhone).slice(0, 6)}…`);
          }

          if (existing) {
            const driver = existing as DriverRecord;
            driverId = driver.id;
            logger.log(`[Webhook] Found existing driver: ${driver.name} (ID: ${driverId})`);
            logger.log(`[Webhook] Current stats - Risk: ${driver.risk_score}, Level: ${driver.risk_level}, Deliveries: ${driver.total_deliveries}, Status: ${driver.status}`);
            const driverPatch: Record<string, unknown> = {};
            if (normalizedDriverPhone && driver.phone !== normalizedDriverPhone) {
              driverPatch.phone = normalizedDriverPhone;
            }
            if (dadosMotorista.plate && driver.vehicle_plate !== dadosMotorista.plate) {
              driverPatch.vehicle_plate = dadosMotorista.plate;
            }
            if (dadosMotorista.photoUrl && driver.photo_url !== dadosMotorista.photoUrl) {
              driverPatch.photo_url = dadosMotorista.photoUrl;
            }
            if (dadosMotorista.vehicleType && driver.vehicle_type !== dadosMotorista.vehicleType) {
              driverPatch.vehicle_type = dadosMotorista.vehicleType;
            }
            if (Object.keys(driverPatch).length > 0) {
              const { error: updateError } = await supabase
                .from('drivers')
                .update(driverPatch)
                .eq('id', driverId);
              if (updateError) logger.error(`[Webhook] Falha ao atualizar dados do motorista: ${updateError.message}`);
            }
          } else {
            isNewDriver = true;
            const { data: newDriver, error: createError } = await supabase
              .from('drivers')
              .insert({
                lalamove_id: lalamoveDriverId,
                name: driverData.driverName || 'Unknown',
                phone: normalizedDriverPhone,
                vehicle_type: dadosMotorista.vehicleType ?? 'MOTORCYCLE',
                vehicle_plate: dadosMotorista.plate,
                photo_url: dadosMotorista.photoUrl,
                status: 'PENDING_APPROVAL',
                risk_score: 5.0,
                risk_level: 'HIGH',
              })
              .select('id')
              .single();
            
            if (createError) {
              logger.error(`[Webhook] Failed to create driver: ${createError.message}`);
              throw createError;
            }
            
            driverId = (newDriver as OrderIdRecord).id;
            logger.log(`[Webhook] Created NEW driver: ${driverData.driverName || 'Unknown'} (ID: ${driverId})`);
          }
          
          if (orderUuid) {
            // Etapa 99: o telefone do motorista vive tambem no pedido
            // (`lalamove_orders.driver_phone`) — e de la que as telas e o
            // motor de mensageria leem quando ha troca de motorista.
            // Etapa 093: a atribuicao de motorista era um UPDATE cru de status,
            // sem guarda e sem historico ? um DRIVER_ASSIGNED atrasado devolvia
            // pedido concluido para 'MATCHED'. O status passa pelo helper (que
            // registra old_status e recusa rebaixar estado terminal) ANTES do
            // UPDATE do motorista: o helper le o status atual para o old_status,
            // entao nao pode rodar depois do patch.
            await updateOrderStatus(orderUuid, 'MATCHED', {
              driver_id: driverId,
              driver_name: driverData.driverName ?? null,
            });

            const orderPatch: Record<string, unknown> = { driver_id: driverId };
            if (normalizedDriverPhone) orderPatch.driver_phone = normalizedDriverPhone;
            const { data: orderData, error: linkError } = await supabase
              .from('lalamove_orders')
              .update(orderPatch)
              .eq('id', orderUuid)
              .select('auto_notify_supplier, supplier_contact, customer_name, internal_order_id, pickup_address')
              .single();
            exigirGravacao('vinculo do motorista ao pedido', { error: linkError });
            
            logger.log(`[Webhook] Linked driver ${driverId} to order ${orderUuid}`);

            // GUARDIAN: Automate supplier notification
            if (orderData?.auto_notify_supplier && orderData?.supplier_contact) {
              logger.log(`[Guardian] Automating notification to supplier: ${orderData.supplier_contact}`);
              try {
                await sendNotification(
                  'DRIVER_ASSIGNED',
                  'Motorista designado',
                  `Olá! O motorista ${driverData.driverName || 'da Lalamove'} foi designado para a coleta do pedido ${orderData.internal_order_id || orderUuid}. Ele está a caminho de ${orderData.pickup_address}.`,
                  'INFO', driverId, orderUuid,
                  [{ role: 'supplier', channel: 'whatsapp', to: orderData.supplier_contact }],
                );
              } catch (notifyError) {
                logger.error(`[Guardian] Failed to notify supplier: ${notifyError}`);
              }
            }
          }
          
          // DT-41/P-16: `driver_auto_evaluation` e um kill-switch de produto e
          // esta desligada em producao; sem esta leitura o webhook avaliava
          // sempre e a flag nao decidia nada. Sem linha na tabela = avalia
          // (mesmo default do seed da migration 20260513180430).
          // AI-B19/DT-06: a avaliacao sai pela fila, nao por fetch sincrono —
          // `evaluate-driver` lento fazia a Lalamove reenviar o evento.
          const avaliaAutomaticamente = await driverAutoEvaluationEnabled(supabase as unknown as FeatureFlagReader);
          if (avaliaAutomaticamente) {
            const { error: evalQueueError } = await supabase.rpc('add_job', {
              p_type: 'evaluation',
              p_payload: { driverId, orderId: orderUuid, driverName: driverData.driverName },
              // Prioridade 3: acima do geo (2), abaixo da notificacao (5).
              p_priority: 3,
              p_max_attempts: 3,
              p_dedup_key: `evaluation:${driverId}:${orderUuid ?? 'sem-pedido'}`,
              p_metadata: { source: 'lalamove-webhook', event: eventType },
            });
            if (evalQueueError) {
              logger.error(`[Webhook] Falha ao enfileirar avaliacao do motorista ${driverId}:`, evalQueueError);
            } else {
              logger.log(`[Webhook] Avaliacao do motorista ${driverId} enfileirada`);
            }
          } else {
            logger.log(`[Webhook] Avaliacao automatica desligada pela flag driver_auto_evaluation.`);
          }

          // M1 (etapa 96 do plano de mensageria): briefing da atribuicao sai
          // sem operador. A rota e o texto vem de `notification_routes` /
          // `message_templates`; as variaveis, do pedido.
          await notifyDriverEvent('DRIVER_ASSIGNED', driverId, orderUuid);

          // M3 (etapa 103): localizacao da coleta e contato do responsavel em
          // mensagem propria. O motor manda um template por disparo, entao o M3
          // precisa de `seq` e `key` explicitos — senao o M1 vence por menor
          // `key` e o link do mapa nunca chega ao motorista.
          await notifyDriverEvent(
            'DRIVER_ASSIGNED',
            driverId,
            orderUuid,
            undefined,
            1,
            'M3_LOCALIZACAO_CONTATO',
          );
        }
        break;
      }
      
      case 'ORDER_STATUS_CHANGED': {
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          if (orderUuid) {
            const newLalamoveStatus = payload.data?.status || payload.status;
            // Sem fallback: status que a gente nao conhece NAO vira 'ON_GOING'
            // (era o que ressuscitava pedido ja concluido). So loga e segue.
            const mappedStatus = mapLalamoveStatus(newLalamoveStatus);
            if (mappedStatus === null) {
              logger.warn(`[Webhook] Status Lalamove desconhecido ignorado: ${String(newLalamoveStatus)}`);
              registrarFalha('auditoria de status desconhecido', await supabase.from('webhook_events').insert({
                event_type: 'UNKNOWN_STATUS_IGNORED',
                lalamove_order_id: lalamoveOrderId,
                raw_payload: { status: newLalamoveStatus ?? null, timestamp: payload.timestamp ?? null },
                processed: true,
                error_message: `status desconhecido: ${String(newLalamoveStatus)}`,
              }));
              break;
            }
            const { oldStatus, applied } = await updateOrderStatus(orderUuid, mappedStatus, {
              lalamove_status: newLalamoveStatus,
              previous_status: payload.data?.previousStatus ?? null,
              timestamp: payload.timestamp,
            });
            // Etapa 068: a v3 so manda ORDER_STATUS_CHANGED; sem este despacho os
            // efeitos de coleta/entrega/cancelamento nunca rodavam.
            if (applied) {
              if (mappedStatus === 'PICKED_UP') await efeitoPickedUp(orderUuid, payload);
              else if (mappedStatus === 'COMPLETED') await efeitoCompleted(orderUuid, lalamoveOrderId, oldStatus);
              else if (mappedStatus === 'CANCELLED') await efeitoCancelled(orderUuid, lalamoveOrderId, payload);
            }
          } else {
            logger.log(`[Webhook] Order ${lalamoveOrderId} not found in database`);
          }
        }
        break;
      }
      
      case 'ORDER_PICKED_UP': {
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          if (orderUuid) {
            await updateOrderStatus(orderUuid, 'PICKED_UP', { picked_up_at: payload.timestamp || new Date().toISOString() });
            await efeitoPickedUp(orderUuid, payload);
          }
        }
        break;
      }
      
      case 'ORDER_COMPLETED': {
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          if (orderUuid) {
            const { oldStatus } = await updateOrderStatus(orderUuid, 'COMPLETED', { completed_at: payload.timestamp || new Date().toISOString() });
            await efeitoCompleted(orderUuid, lalamoveOrderId, oldStatus);
          }
        }
        break;
      }
      
      case 'ORDER_CANCELLED':
      case 'ORDER_CANCELED': {
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          if (orderUuid) {
            const reason = payload.data?.reason || payload.reason || 'Cancelado via Lalamove';
            const { applied } = await updateOrderStatus(orderUuid, 'CANCELLED', { cancel_reason: reason, cancelled_at: payload.timestamp || new Date().toISOString() });
            // Pedido ja cancelado nao avisa de novo.
            if (applied) await efeitoCancelled(orderUuid, lalamoveOrderId, payload);
          }
        }
        break;
      }
      
      case 'DRIVER_LOCATION_UPDATED': {
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          const locationData = payload.data || {};
          
          if (orderUuid && locationData.latitude && locationData.longitude) {
            const { data: order } = await supabase.from('lalamove_orders').select('driver_id').eq('id', orderUuid).single();
            const orderData = order as OrderDriverRecord | null;

            // Etapa 41/43 do plano Google: a linha de active_tracking e o que liga o
            // motor geo (trigger geo_evaluate_tracking + jobs route_plan/eta).
            // Antes daqui so existia UPDATE: pedido sem linha tinha a posicao
            // descartada em silencio e o rastreio nunca comecava. O UPSERT cria no
            // primeiro DRIVER_LOCATION_UPDATED e mantem o caminho de hoje quando a
            // linha ja existe. ON CONFLICT order_id porque a coluna e UNIQUE.
            let trackingId: string | null = null;

            if (orderData?.driver_id) {
              const { data: upserted, error: trackingError } = await supabase
                .from('active_tracking')
                .upsert({
                  order_id: orderUuid,
                  driver_id: orderData.driver_id,
                  current_latitude: locationData.latitude,
                  current_longitude: locationData.longitude,
                  speed: locationData.speed || 0,
                  heading: locationData.heading || 0,
                  last_updated: new Date().toISOString(),
                }, { onConflict: 'order_id' })
                .select('id')
                .maybeSingle();
              trackingId = (upserted as TrackingRecord | null)?.id ?? null;
              if (trackingError) logger.error(`[Webhook] Tracking upsert failed: ${trackingError.message}`);
            } else {
              // driver_id e NOT NULL em active_tracking: sem motorista vinculado
              // nao ha como abrir a linha. Logar evita perder o caso em silencio.
              logger.error(`[Webhook] Pedido ${orderUuid} sem driver_id: posicao recebida mas rastreio nao iniciado`);
            }

            if (trackingId) {
              registrarFalha('posicao do motorista', await supabase.from('driver_locations').insert({
                tracking_id: trackingId,
                latitude: locationData.latitude,
                longitude: locationData.longitude,
                speed_kmh: locationData.speed || 0,
                heading_degrees: locationData.heading || 0,
              }));
            }
            
            if (orderData?.driver_id) {
              registrarFalha('evento de rastreio', await supabase.from('tracking_events').insert({
                order_id: orderUuid,
                driver_id: orderData.driver_id,
                latitude: locationData.latitude,
                longitude: locationData.longitude,
                speed: locationData.speed || 0,
                heading: locationData.heading || 0,
                event_type: 'LOCATION_UPDATE',
              }));
            }
          }
        }
        break;
      }

      // ── Etapa 1: cobertura completa de eventos oficiais Lalamove v3 ──

      case 'POD_STATUS_CHANGED': {
        // Payload: { orderId, data: { stopId, stopIndex, status, image, deliveredAt } }
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          const podData = payload.data || {};
          const stopStatus = (podData.status as string | undefined)?.toUpperCase() || 'PENDING';
          const stopIndex = typeof podData.stopIndex === 'number' ? podData.stopIndex : null;
          const stopId = (podData as Record<string, unknown>).stopId as string | undefined;
          const imageUrl = (podData as Record<string, unknown>).image as string | undefined;
          const deliveredAt = (podData as Record<string, unknown>).deliveredAt as string | undefined;

          if (orderUuid) {
            const normalizedPod = ['delivered','failed','pending'].includes(stopStatus.toLowerCase())
              ? stopStatus.toLowerCase() : 'pending';
            const deliveredIso = deliveredAt ?? ((stopStatus === 'DELIVERED' || stopStatus === 'SIGNED') ? new Date().toISOString() : null);
            // Etapa 128 (M-049): o evento so grava o que veio. Antes, um segundo
            // POD_STATUS_CHANGED da mesma parada sem imagem zerava `pod_image_url` e
            // `pod_delivered_at` do evento anterior - a entrega perdia o comprovante e
            // voltava a disparar o alerta de POD faltante.
            const updates: Record<string, unknown> = { pod_status: normalizedPod };
            if (imageUrl) updates.pod_image_url = imageUrl;
            if (deliveredIso) updates.pod_delivered_at = deliveredIso;
            // Etapa 242: a prova e de UMA parada. Antes, quando stopIndex nao vinha
            // (ausente, string, ou so stopId), o filtro por parada era descartado e o
            // UPDATE carimbava imagem e status em TODAS as paradas do pedido. Resolve a
            // parada primeiro -- por stop_index e, faltando ele, por stop_id -- e sem
            // parada unica nao escreve, igual ao caso de pedido sem driver_id acima.
            const stopRow = await resolveStopRow(orderUuid, stopIndex, stopId);
            if (stopRow) {
              exigirGravacao('comprovante da parada', await supabase.from('lalamove_stops')
                .update(updates).eq('id', stopRow.id));
            } else {
              logger.error(
                `[Webhook] POD ${stopStatus} do pedido ${lalamoveOrderId} sem parada identificada ` +
                `(stopIndex=${String(stopIndex)}, stopId=${String(stopId)}): nada gravado`,
              );
            }

            // Etapa 2: persistir POD granular em lalamove_stop_proofs (upsert por stop_id)
            if (stopRow?.id) {
              // Mesma regra do UPDATE acima: upsert por stop_id sobrescreve a linha
              // inteira, entao campo ausente no evento NAO pode virar null.
              const leituraProva = await supabase.from('lalamove_stop_proofs')
                .select('pod_image_url, pod_delivered_at')
                .eq('stop_id', stopRow.id)
                .maybeSingle();
              // Lida com falha, o upsert abaixo zeraria a imagem ja gravada.
              exigirLeitura('prova atual', leituraProva, eventType);
              const { data: currentProof } = leituraProva;
              const proofAtual = currentProof as { pod_image_url?: string | null; pod_delivered_at?: string | null } | null;
              exigirGravacao('stop_proof POD', await supabase.from('lalamove_stop_proofs').upsert({
                stop_id: stopRow.id,
                order_id: orderUuid,
                pod_status: normalizedPod,
                pod_image_url: imageUrl ?? proofAtual?.pod_image_url ?? null,
                pod_delivered_at: deliveredIso ?? proofAtual?.pod_delivered_at ?? null,
                raw_payload: payload as unknown as Record<string, unknown>,
              }, { onConflict: 'stop_id' }));
            }

            if (stopStatus === 'DELIVERED' || stopStatus === 'SIGNED') {
              exigirGravacao('pod_received', await supabase.from('lalamove_orders')
                .update({ pod_received: true }).eq('id', orderUuid));
            }

            // Etapa 130: status REAL do pedido — este evento nao muda estado.
            const podStatusAtual = await statusAtualDoPedido(lalamoveOrderId);
            if (podStatusAtual) registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
              order_id: orderUuid,
              status: podStatusAtual,
              change_reason: `POD_STATUS_CHANGED: ${stopStatus}`,
              metadata: { stopId, stopIndex, image: imageUrl, deliveredAt },
            }));

            if (stopStatus === 'FAILED') {
              await sendNotification('POD_FAILED', 'Falha na Prova de Entrega',
                `Pedido ${lalamoveOrderId} — stop ${stopIndex ?? '?'} não pôde ser entregue.`,
                'WARNING', undefined, orderUuid);
            }
            logger.log(`[Webhook] POD ${stopStatus} for order ${lalamoveOrderId} stop ${stopIndex}`);
          }
        }
        break;
      }

      case 'POP_STATUS_CHANGED': {
        // Payload: { orderId, data: { stopId, stopIndex, image, pickedUpAt } }
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          const popData = payload.data || {};
          // Etapa 242: aqui o default era 0, entao um POP sem indice carimbava a
          // parada 0 (a coleta de outro cliente). Sem parada identificada nao grava.
          const stopIndex = typeof popData.stopIndex === 'number' ? popData.stopIndex : null;
          const stopId = (popData as Record<string, unknown>).stopId as string | undefined;
          const imageUrl = (popData as Record<string, unknown>).image as string | undefined;
          const pickedUpAt = (popData as Record<string, unknown>).pickedUpAt as string | undefined;

          if (orderUuid) {
            // Etapa 2: persistir POP granular em lalamove_stop_proofs
            const sRow = await resolveStopRow(orderUuid, stopIndex, stopId);
            if (!sRow) {
              logger.error(
                `[Webhook] POP do pedido ${lalamoveOrderId} sem parada identificada ` +
                `(stopIndex=${String(stopIndex)}, stopId=${String(stopId)}): nada gravado`,
              );
            }
            if (sRow?.id) {
              exigirGravacao('stop_proof POP', await supabase.from('lalamove_stop_proofs').upsert({
                stop_id: sRow.id,
                order_id: orderUuid,
                pop_status: 'picked_up',
                pop_image_url: imageUrl ?? null,
                pop_picked_up_at: pickedUpAt ?? new Date().toISOString(),
                raw_payload: payload as unknown as Record<string, unknown>,
              }, { onConflict: 'stop_id' }));
            }

            registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
              order_id: orderUuid,
              status: 'PICKED_UP',
              change_reason: 'POP_STATUS_CHANGED',
              metadata: { stopId, stopIndex, pop_image_url: imageUrl, picked_up_at: pickedUpAt },
            }));
            logger.log(`[Webhook] POP received for order ${lalamoveOrderId} stop ${stopIndex}`);
          }
        }
        break;
      }

      case 'DELIVERY_CODE_STATUS_CHANGED': {
        // Payload: { orderId, data: { code, status } } — Etapa 3 adiciona colunas dedicadas.
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          const codeData = payload.data || {};
          const code = (codeData as Record<string, unknown>).code as string | undefined;
          const codeStatus = ((codeData as Record<string, unknown>).status as string | undefined)?.toUpperCase();

          if (orderUuid) {
            // Etapa 130: codigo de entrega nao muda o estado do pedido.
            const codeStatusAtual = await statusAtualDoPedido(lalamoveOrderId);
            if (codeStatusAtual) registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
              order_id: orderUuid,
              status: codeStatusAtual,
              change_reason: `DELIVERY_CODE_STATUS_CHANGED: ${codeStatus ?? 'UNKNOWN'}`,
              metadata: { delivery_code: code, delivery_code_status: codeStatus },
            }));
            logger.log(`[Webhook] Delivery code ${code} status=${codeStatus} for order ${lalamoveOrderId}`);
          }
        }
        break;
      }

      case 'ORDER_REPLACED': {
        // Payload: { orderId (novo), data: { previousOrderId | oldOrderId, reason } }
        // Etapa 4: registra trilha de auditoria idempotente em `lalamove_order_replacements`.
        const replaceData = (payload.data ?? {}) as Record<string, unknown>;
        const previousOrderId = (replaceData.previousOrderId as string | undefined)
          ?? (replaceData.oldOrderId as string | undefined);
        const reason = (replaceData.reason as string | undefined) ?? null;

        if (!previousOrderId || !lalamoveOrderId) {
          logger.log('[Webhook] ORDER_REPLACED: payload incompleto', { previousOrderId, lalamoveOrderId });
          break;
        }

        if (previousOrderId === lalamoveOrderId) {
          logger.log('[Webhook] ORDER_REPLACED: IDs iguais, ignorando', { lalamoveOrderId });
          break;
        }

        // Resolve o UUID pelo ID anterior; se já foi migrado antes, tenta pelo novo (idempotência).
        let orderUuid = await getOrderUuid(previousOrderId);
        if (!orderUuid) {
          orderUuid = await getOrderUuid(lalamoveOrderId);
        }

        if (!orderUuid) {
          logger.log(`[Webhook] ORDER_REPLACED: pedido não encontrado (${previousOrderId} -> ${lalamoveOrderId})`);
          break;
        }

        // Trilha de auditoria idempotente (unique em previous+new).
        const { error: auditError } = await supabase
          .from('lalamove_order_replacements')
          .upsert(
            {
              order_id: orderUuid,
              previous_lalamove_id: previousOrderId,
              new_lalamove_id: lalamoveOrderId,
              reason,
              raw_payload: payload as unknown as Record<string, unknown>,
            },
            { onConflict: 'previous_lalamove_id,new_lalamove_id', ignoreDuplicates: true },
          );

        if (auditError) {
          logger.error('[Webhook] ORDER_REPLACED: falha ao gravar trilha', auditError);
        }

        // Atualiza lalamove_id somente se ainda estiver no ID antigo (evita sobrescrever migrações posteriores).
        const { data: updated, error: updateError } = await supabase
          .from('lalamove_orders')
          .update({ lalamove_id: lalamoveOrderId, updated_at: new Date().toISOString() })
          .eq('id', orderUuid)
          .eq('lalamove_id', previousOrderId)
          .select('id, driver_id');

        exigirGravacao('lalamove_id do pedido substituido', { error: updateError });

        // Só registra no histórico quando a substituição foi efetivamente aplicada agora.
        if (updated && updated.length > 0) {
          // Etapa 130: trocar o ID Lalamove nao muda o estado do pedido.
          const replacedStatusAtual = await statusAtualDoPedido(lalamoveOrderId);
          if (replacedStatusAtual) registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
            order_id: orderUuid,
            status: replacedStatusAtual,
            change_reason: `ORDER_REPLACED: ${previousOrderId} -> ${lalamoveOrderId}`,
            metadata: { previous_order_id: previousOrderId, new_order_id: lalamoveOrderId, reason },
          }));

          // Etapa 100: o motorista antigo fica com um pedido que nao e mais dele.
          // Sem aviso ele segue para uma coleta que a Lalamove ja repassou, e o
          // cliente recebe dois motoristas. M8 vem da rota ORDER_CANCELLED
          // ("nao siga para a coleta"), que e exatamente o que a troca significa
          // para quem perdeu o pedido. O aviso ao novo motorista (M1) continua
          // saindo do DRIVER_ASSIGNED, que a Lalamove manda com o id novo.
          const { data: replacedOrder } = await supabase.from('lalamove_orders')
            .select('driver_id')
            .eq('id', orderUuid)
            .maybeSingle();
          await notifyDriverEvent(
            'ORDER_CANCELLED',
            (replacedOrder as OrderDriverRecord | null)?.driver_id,
            orderUuid,
            { order_number: lalamoveOrderId },
          );
          logger.log(`[Webhook] Order replaced: ${previousOrderId} -> ${lalamoveOrderId}`);
        } else {
          logger.log(`[Webhook] ORDER_REPLACED: já processado anteriormente (${previousOrderId} -> ${lalamoveOrderId})`);
        }
        break;
      }

      case 'ORDER_EDITED': {
        // Payload: { orderId, data: { stops?, priceBreakdown? } }
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          const editData = payload.data || {};
          const priceBreakdown = (editData as Record<string, unknown>).priceBreakdown as Record<string, unknown> | undefined;

          if (orderUuid) {
            // Etapa 107: o "antes" tem que ser lido antes de gravar o total novo.
            const [{ data: editedOrder }, { data: previousStops }] = await Promise.all([
              supabase.from('lalamove_orders').select('driver_id,total_cost,scheduled_at').eq('id', orderUuid).maybeSingle(),
              supabase.from('lalamove_stops').select('stop_index,address,contact_name,contact_phone').eq('order_id', orderUuid),
            ]);
            const totalBefore = (editedOrder as { total_cost?: number | null } | null)?.total_cost;
            const scheduledBefore = (editedOrder as { scheduled_at?: string | null } | null)?.scheduled_at;
            const diff = diffOrderEdit(editData as Record<string, unknown>, (previousStops ?? []) as StoredStop[], totalBefore, scheduledBefore);

            if (priceBreakdown?.total !== undefined) {
              const totalNum = Number(priceBreakdown.total);
              if (!Number.isNaN(totalNum)) {
                exigirGravacao('total do pedido', await supabase.from('lalamove_orders')
                  .update({ total_cost: totalNum, updated_at: new Date().toISOString() })
                  .eq('id', orderUuid));
              }
            }
            // M7: horario agendado tambem muda no ORDER_EDITED; gravar para a
            // proxima edicao comparar com o valor certo.
            if (diff.scheduledAt) {
              const { error: scheduleError } = await supabase.from('lalamove_orders')
                .update({ scheduled_at: diff.scheduledAt, updated_at: new Date().toISOString() })
                .eq('id', orderUuid);
              if (scheduleError) logger.warn(`[Webhook] Order ${lalamoveOrderId} scheduled_at not updated: ${scheduleError.message}`);
            }
            // Etapa 130: editar o pedido nao muda o estado.
            const editStatusAtual = await statusAtualDoPedido(lalamoveOrderId);
            if (editStatusAtual) registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
              order_id: orderUuid,
              status: editStatusAtual,
              change_reason: 'ORDER_EDITED',
              metadata: { priceBreakdown, stops: (editData as Record<string, unknown>).stops },
            }));
            // Etapa 107: sem atualizar a parada, a proxima edicao compararia com
            // dado velho e o aviso sairia errado.
            for (const patch of diff.patches) {
              const { stopIndex, ...fields } = patch;
              if (Object.keys(fields).length === 0) continue;
              const { error: patchError } = await supabase.from('lalamove_stops')
                .update(fields).eq('order_id', orderUuid).eq('stop_index', stopIndex);
              if (patchError) logger.warn(`[Webhook] Order ${lalamoveOrderId} stop ${stopIndex} not updated: ${patchError.message}`);
            }
            // M7 (etapa 96): o motorista precisa confirmar que viu a mudanca.
            if (diff.summary) {
              await notifyDriverEvent('ORDER_EDITED', (editedOrder as OrderDriverRecord | null)?.driver_id, orderUuid, {
                change_summary: diff.summary,
              });
            }
            logger.log(`[Webhook] Order ${lalamoveOrderId} edited`);
          }
        }
        break;
      }

      case 'ORDER_CREATED': {
        // Pedidos originados fora do app (ex.: dashboard Lalamove).
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          if (!orderUuid) {
            const createData = payload.data || {};
            logger.log(`[Webhook] External ORDER_CREATED ${lalamoveOrderId} — not in our DB, registering minimal record`);
            const veiculoExterno = veiculoDoEvento(createData as Record<string, unknown>, null);
            const servicoExterno = veiculoExterno ? String((createData as Record<string, unknown>).serviceType ?? '').trim().toUpperCase() : '';
            exigirGravacao('pedido externo', await supabase.from('lalamove_orders').insert({
              lalamove_id: lalamoveOrderId,
              status: 'ASSIGNING_DRIVER',
              pickup_address: (createData as Record<string, unknown>).pickupAddress as string ?? 'External',
              delivery_address: (createData as Record<string, unknown>).deliveryAddress as string ?? 'External',
              customer_name: (createData as Record<string, unknown>).customerName as string ?? 'External',
              customer_phone: (createData as Record<string, unknown>).customerPhone as string ?? '',
              vehicle_type: veiculoExterno ?? 'MOTORCYCLE',
              ...(servicoExterno ? { service_type: servicoExterno } : {}),
              quotation_id: (createData as Record<string, unknown>).quotationId as string ?? null,
              share_link: (createData as Record<string, unknown>).shareLink as string ?? null,
              tags: ['external'],
              metadata: createData,
            }));
          } else {
            logger.log(`[Webhook] ORDER_CREATED ${lalamoveOrderId} already known internally`);
          }
        }
        break;
      }

      case 'ORDER_AMOUNT_CHANGED': {
        // Payload: { orderId, data: { priceBreakdown, priorityFee } }
        if (lalamoveOrderId) {
          const orderUuid = await getOrderUuid(lalamoveOrderId);
          const amountData = payload.data || {};
          const priceBreakdown = (amountData as Record<string, unknown>).priceBreakdown as Record<string, unknown> | undefined;
          const priorityFee = (amountData as Record<string, unknown>).priorityFee as string | number | undefined;

          if (orderUuid) {
            if (priceBreakdown?.total !== undefined) {
              const totalNum = Number(priceBreakdown.total);
              if (!Number.isNaN(totalNum)) {
                exigirGravacao('total do pedido', await supabase.from('lalamove_orders')
                  .update({ total_cost: totalNum, updated_at: new Date().toISOString() })
                  .eq('id', orderUuid));
              }
            }
            // Etapa 130: mudanca de preco nao muda o estado.
            const amountStatusAtual = await statusAtualDoPedido(lalamoveOrderId);
            if (amountStatusAtual) registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
              order_id: orderUuid,
              status: amountStatusAtual,
              change_reason: `ORDER_AMOUNT_CHANGED (priorityFee=${priorityFee ?? 'n/a'})`,
              metadata: { priceBreakdown, priorityFee },
            }));
            logger.log(`[Webhook] Order ${lalamoveOrderId} amount changed. Priority fee: ${priorityFee}`);
          }
        }
        break;
      }

      case 'WALLET_BALANCE_CHANGED': {
        // Payload: { data: { balance, currency, delta, reason } } — sem orderId.
        const walletData = payload.data || {};
        const balance = (walletData as Record<string, unknown>).balance as string | number | undefined;
        const currency = (walletData as Record<string, unknown>).currency as string | undefined;
        const delta = (walletData as Record<string, unknown>).delta as string | number | undefined;
        logger.log(`[Webhook] Wallet balance changed: ${balance} ${currency ?? ''} (delta=${delta})`);

        const balanceNum = Number(balance ?? NaN);
        // Alerta se saldo baixo (< 50 unidades da moeda)
        if (!Number.isNaN(balanceNum) && balanceNum < 50) {
          await sendNotification('WALLET_LOW_BALANCE', 'Saldo Lalamove Baixo',
            `Saldo atual ${balanceNum} ${currency ?? ''}. Faça um top-up para evitar bloqueio de pedidos.`,
            'WARNING');
        }
        break;
      }

      default:
        logger.log(`[Webhook] Unhandled event type: ${eventType}`);
    }
    
    // Mark processed
    await marcarProcessado(supabase, webhookId);
    
    return jsonResponse({ success: true, webhookId, eventType }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
    
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error("[Webhook] Internal Error:", errorMessage);
    return erro(req, 'Internal server error', 500, { ...corsFor(req), 'Content-Type': 'application/json' });
  }
  });
});
