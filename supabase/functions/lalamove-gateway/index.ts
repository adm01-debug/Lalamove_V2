import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsFor } from "../_shared/cors.ts";
import { isUnsupported, routeAction, translateParams } from './route.ts';
import {
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  jsonResponse,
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
 * Etapa 27 — telemetria por endpoint em `query_telemetry`.
 * Best-effort: nunca deve derrubar a requisição principal.
 */
async function recordQueryTelemetry(context: {
  action: string;
  durationMs: number;
  status: number;
  errorMessage?: string | null;
}): Promise<void> {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey) return;

  const severity =
    context.status >= 400 ? 'error' : context.durationMs >= 3000 ? 'slow' : 'normal';

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);
    const { error } = await admin.from('query_telemetry').insert({
      operation: 'lalamove',
      table_name: 'lalamove_gateway',
      rpc_name: context.action,
      duration_ms: Math.max(0, Math.round(context.durationMs)),
      severity,
      error_message: context.errorMessage ?? null,
    });
    if (error) console.error('[lalamove-gateway] telemetry insert failed', error.message);
  } catch (err) {
    console.error('[lalamove-gateway] telemetry error', err);
  }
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

  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();

  try {
    // ── 1. Autenticação obrigatória ────────────────────────────────────────
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return json({ error: 'Unauthorized' }, 401, requestId);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return json({ error: 'Unauthorized' }, 401, requestId);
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
        return json({ error: `Ação "${action}" não é reconhecida`, requestId }, 400, requestId);
      }
      if (isUnsupported(routed)) {
        return json({ error: routed.reason, action, requestId }, 501, requestId);
      }
      const functionsBase = Deno.env.get('SUPABASE_URL');
      if (!functionsBase) {
        return json({ error: 'SUPABASE_URL ausente no ambiente da função' }, 500, requestId);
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
      // chega como `page`/`size` na query (contrato do cliente), mas a UAPI
      // pagina por `page_no`/`page_size` no corpo — sem esta tradução a edge
      // assume a página 1 e "Próxima" devolve a mesma lista de novo.
      const page = Number((payload.params ?? {}).page);
      const size = Number((payload.params ?? {}).size);
      if (Number.isFinite(page) || Number.isFinite(size)) {
        localBody = {
          ...(Number.isFinite(page) && page > 0 ? { page_no: page } : {}),
          ...(Number.isFinite(size) && size > 0 ? { page_size: size } : {}),
        };
      }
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
      await recordQueryTelemetry({
        action,
        durationMs: Date.now() - startedAt,
        status: aborted ? 504 : 502,
        errorMessage: failureMessage,
      });
      return json({ error: failureMessage, requestId }, aborted ? 504 : 502, requestId);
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
      await recordQueryTelemetry({
        action,
        durationMs,
        status: 502,
        errorMessage: 'Resposta inválida do proxy Lalamove',
      });
      return json(
        { error: 'Resposta inválida do proxy Lalamove', status: upstream.status, requestId },
        502,
        requestId,
      );
    }

    // ── 6. Etapa 27/28 — telemetria por endpoint e alerta de auth ──────────
    const uapiRet = extractUapiRet(parsed);
    const isAuthFailure =
      (upstream.status === 401 || upstream.status === 502) || uapiRet === 10007 || uapiRet === 10001;

    await recordQueryTelemetry({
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
      return json(
        { error: `Proxy error: ${upstream.status}`, status: upstream.status, requestId },
        upstream.status >= 500 ? 502 : upstream.status,
        requestId,
      );

    }

    return json(parsed, 200, requestId);
  } catch (err) {
    // err.message pode carregar env ausente, URL interna ou detalhe de driver de
    // banco. O requestId liga a reclamacao do usuario ao log do servidor.
    console.error('[lalamove-gateway] falha nao prevista', requestId, err instanceof Error ? err.message : err);
    return json({ error: 'Erro interno no gateway', requestId }, 500, requestId);
  }
});
