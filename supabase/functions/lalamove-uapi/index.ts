import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { logger } from "../_shared/logger.ts";
import {
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  jsonResponse,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { requireRole } from "../_shared/auth.ts";
import { enfileirarEscrita, resolverEscrita, vaiParaFila } from "./escritaUapi.ts";
import { statusPodeAvancar, UAPI_STATUS_PARA_LOCAL } from "./import-status.ts";
import {
  iniciarCiclo,
  lerCursor,
  MAX_PAGES_PADRAO,
  montarCursor,
  proximoCursor,
  serviceTypeDoVeiculo,
} from "./import-history.ts";
import { evaluateSessionHealth } from "./session-health.ts";
import {
  EMPTY_STATEMENT_PAGE,
  isBeyondHistory,
  statementItems,
  STATEMENT_PAGE_SIZE,
} from "./statement-history.ts";
import {
  buildStatementPage,
  statementPageRange,
  type StatementItem,
} from "./statement-items.ts";

import { corsFor } from "../_shared/cors.ts";
import { TIMEOUT_MEDIO_MS } from "../_shared/httpTimeout.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { recordQueryTelemetry } from "../_shared/queryTelemetry.ts";
import { appRevision, appVersion } from "../_shared/uapiVersion.ts";

const UAPI_BASE_URL = 'https://br-uapi.lalamove.com/index.php';
const HCOUNTRY = '20000';
const CITY_ID = '21001';
const HLANG = 'pt_BR';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
// Chaves da API v3 (Partner Portal) — secrets do projeto, lidos também por
// `lalamove-api`. Aqui só para a tela informar se estão configuradas.
const LALAMOVE_V3_API_KEY = Deno.env.get('LALAMOVE_API_KEY') ?? '';
const LALAMOVE_V3_API_SECRET = Deno.env.get('LALAMOVE_API_SECRET') ?? '';

// Anti-WAF headers required for UAPI
const UAPI_HEADERS: HeadersInit = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8',
  'Origin': 'https://web.lalamove.com',
  'Referer': 'https://web.lalamove.com/',
  'X-LLM-LOCATION': 'BR',
  'Accept': 'application/json, text/plain, */*',
};

// Generate _su parameter (session URL token)
function generateSu(): string {
  return `${Date.now()}ehll${Math.floor(Math.random() * 1e10)}`;
}

// Generate device_id (UUID v4)
function generateDeviceId(): string {
  return crypto.randomUUID();
}

// Build UAPI query string
// Deadline do upstream, no mesmo valor do lalamove-gateway. Sem ele, uma UAPI
// lenta prende a requisicao ate o limite da plataforma e o operador nao recebe
// nem erro nem resultado.
const TIMEOUT_MS = 25_000;

/** Fetch com AbortController e clearTimeout, como em lalamove-gateway/index.ts. */
async function fetchComTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function buildUapiUrl(method: string, su?: string, deviceId?: string): string {
  const _su = su || generateSu();
  const _t = Math.floor(Date.now() / 1000).toString();

  const params = new URLSearchParams({
    _m: method,
    hcountry: HCOUNTRY,
    _su,
    _t,
    device_id: deviceId || generateDeviceId(),
    version: appVersion(),
    revision: appRevision(),
    os: 'web',
    device_type: 'web',
  });
  
  return `${UAPI_BASE_URL}?${params.toString()}`;
}

// Ações administrativas (set-token, token-status) usam o `requireRole` de
// `_shared/auth.ts`. A cópia local que existia aqui lia o papel só de
// `app_metadata.role`/`user_metadata.role`: como nenhuma conta tem esses campos,
// todo admin real levava 403 (o botão "Atualizar Token" das telas de
// configuração nunca funcionou) e, ao mesmo tempo, qualquer conta podia se
// autopromover escrevendo `user_metadata.role`. O helper resolve por
// `app_metadata.role` (gravável só com service_role) e por `public.user_roles`.

// As telas que gravam a sessão UAPI (`/settings/uapi`, `/settings/lalamove`)
// exigem MFA no front (`ProtectedRoute requireMFA`). Sem a mesma exigência
// aqui, um access token em AAL1 (só o primeiro fator) já trocaria a credencial
// compartilhada. Só bloqueia quem tem fator TOTP verificado: conta sem fator
// não tem como elevar e continua passando — igual quando a consulta de fatores
// falha, para não travar a rotação do token.
async function requireMfaElevation(req: Request): Promise<{ error: Response | null }> {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '');
  const payload = token ? decodeJwtPayload(token) : null;
  const userId = typeof payload?.sub === 'string' ? payload.sub : null;
  if (!userId || payload?.aal !== 'aal1') return { error: null };

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  if (error) {
    logger.error('Falha ao consultar fatores MFA:', error);
    return { error: null };
  }
  const hasVerifiedFactor = (data?.factors ?? []).some(
    (f: { status: string }) => f.status === 'verified',
  );
  if (!hasVerifiedFactor) return { error: null };

  return {
    error: new Response(
      JSON.stringify({
        error: 'mfa_required',
        message: 'Confirme o segundo fator (MFA) antes de trocar a sessão UAPI.',
      }),
      { status: 403, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
    ),
  };
}

/** Lê o payload do JWT sem validar assinatura — o token já passou por `requireRole`. */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

// Build UAPI body (application/x-www-form-urlencoded)
function buildUapiBody(token: string, args: Record<string, unknown> = {}): string {
  const params = new URLSearchParams();
  params.set('token', token);
  params.set('is_ep', '1');
  params.set('hcountry', HCOUNTRY);
  params.set('hlang', HLANG);
  params.set('city_id', CITY_ID);
  params.set('args', JSON.stringify(args));
  return params.toString();
}

// Get active token from database, refresh if needed
// deno-lint-ignore no-explicit-any
async function getActiveToken(supabase: any): Promise<{
  accessToken: string;
  refreshToken: string;
  userFid: string;
  deviceId: string | null;
  wasRefreshed: boolean;
} | null> {
  const { data: session, error } = await supabase
    .rpc('get_active_uapi_token');

  if (error || !session || session.length === 0) {
    logger.error('No active UAPI session found:', error);
    return null;
  }

  const s = session[0];
  
  // If token is < 20 hours old, use as-is
  if (!s.needs_refresh) {
    return {
      accessToken: s.access_token,
      refreshToken: s.refresh_token,
      userFid: s.user_fid || '',
      deviceId: typeof s.device_id === 'string' && s.device_id ? s.device_id : null,
      wasRefreshed: false,
    };
  }

  // AI-B8 (AI-4.2r): este caminho era o SEGUNDO dono do token. Alem dele, o
  // worker `lalamove-token-refresh` tambem renovava — dois escritores na mesma
  // linha de `lalamove_uapi_sessions`, com o refresh de uso unico podendo ser
  // consumido por um e invalidar o outro.
  //
  // A renovacao saiu daqui por um motivo concreto: a chamada direta ao gateway
  // responde `ret 10010 "Gateway signature error"` fora de uma pagina de
  // web.lalamove.com, com ou sem refresh_token. Tentar a cada requisicao que
  // passasse de 20 h so somava latencia e enchia o log de erro, sem nunca
  // renovar. Quem renova de verdade e o coletor (scripts/uapi-collector), e o
  // worker apenas vigia e grava o token quando a renovacao acontece.
  //
  // `needs_refresh` continua vindo da RPC e serve de sinal: o token pode estar
  // vencendo. A edge segue usando o token atual enquanto ele funcionar.
  if (s.needs_refresh) {
    logger.warn(
      'Token UAPI passou da janela segura; renovacao depende do coletor/worker (lalamove-token-refresh)',
    );
  }

  return {
    accessToken: s.access_token,
    refreshToken: s.refresh_token,
    userFid: s.user_fid || '',
    deviceId: typeof s.device_id === 'string' && s.device_id ? s.device_id : null,
    wasRefreshed: false,
  };
}


// AI-1.6: o portal Lalamove trata `device_id` como identidade do aparelho.
// Antes era gerado novo a cada requisicao, entao todo chamado parecia um
// aparelho recem-chegado. Guardamos o id da sessao ativa por requisicao (a edge
// e uma instancia so, o `finally` do handler zera) e so geramos um novo quando
// a sessao ainda nao tem — nesse caso ele e gravado na sessao.
let deviceIdDaSessao: string | null = null;

// Make UAPI request
async function uapiRequest(
  method: string,
  token: string,
  args: Record<string, unknown> = {}
): Promise<{ ret: number; data?: unknown; msg?: string }> {
  if (!deviceIdDaSessao) deviceIdDaSessao = generateDeviceId();
  const url = buildUapiUrl(method, undefined, deviceIdDaSessao);
  const body = buildUapiBody(token, args);

  logger.log(`UAPI Request: ${method}`);

  // Item 803: carteira, extrato e cupons saem por aqui e nao deixavam rastro
  // no painel de telemetria (so o gateway gravava).
  const startedAt = Date.now();
  try {
    const response = await fetchComTimeout(url, {
      method: 'POST',
      headers: UAPI_HEADERS,
      body,
      signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS),
    });

    const result = await response.json();

    if (result.ret !== 0) {
      // B-EDGE-24: `logger.error` grava sempre (inclusive em producao). Logado
      // o `result` cru, pedido, motorista, saldo e token de sessao iam para o
      // log do Supabase. So o codigo e a mensagem saem.
      logger.error(`UAPI ${method} error: ret=${result.ret} msg=${String(result.msg ?? '').slice(0, 200)}`);
    }

    recordQueryTelemetry({
      operation: 'lalamove_uapi',
      tableName: 'lalamove_uapi',
      action: method,
      durationMs: Date.now() - startedAt,
      status: result.ret === 0 ? response.status : 400,
      errorMessage: result.ret === 0 ? null : `ret ${result.ret}${result.msg ? `: ${result.msg}` : ''}`,
    });

    return result;
  } catch (err) {
    recordQueryTelemetry({
      operation: 'lalamove_uapi',
      tableName: 'lalamove_uapi',
      action: method,
      durationMs: Date.now() - startedAt,
      status: 500,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

// Ações cujo resultado pode ser servido do snapshot coletado por navegador
// quando o gateway assinado recusa a chamada direta (ret 10010, 24/11/2026).
// A chave é a ação da edge; o valor resolve o `resource` que o coletor grava.
// Listas paginadas guardam uma chave por página (`recurso:pN`) e as que usam
// cursor (`last_id`) guardam a chave do próprio cursor, porque o painel reenvia
// o mesmo valor ao avançar.
const pageKey = (body: Record<string, unknown>, resource: string) => {
  const page = Number(body?.page_no ?? 1);
  return page > 1 ? `${resource}:p${page}` : resource;
};

const SNAPSHOT_ACTIONS: Record<string, (body: Record<string, unknown>) => string> = {
  'wallet-balance': () => 'wallet_balance',
  'wallet-transactions': (body) => pageKey(body, 'wallet_flow_list'),
  'coupons': (body) => pageKey(body, 'coupon_list_web'),
  'fleet-favorites': (body) => pageKey(body, 'get_fleet:1'),
  'fleet-blocked': (body) => pageKey(body, 'get_fleet:2'),
  'user-info': () => 'get_user_info',
  'corporate-info': () => 'get_corporate',
  'list-orders': (body) =>
    typeof body?.last_id === 'string' && body.last_id ? `order_list_new:${body.last_id}` : 'order_list_new',
  'last-order': () => 'get_laster_order',
  'city-info': () => 'city_info',
  'download-receipt': (body) => `download_pdf_receipt:${String(body?.order_uuid ?? '')}`,
};

// Lê o último snapshot válido. Devolve null quando não há coleta fresca — nesse
// caso o painel recebe o erro real do gateway, nunca dado velho se passando por
// atual.
async function loadSnapshot(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  resource: string,
): Promise<{ payload: unknown; collectedAt: string } | null> {
  const { data, error } = await supabase
    .from('lalamove_uapi_snapshot')
    .select('payload, collected_at')
    .eq('resource', resource)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error) {
    logger.error(`Snapshot ${resource} indisponível:`, error);
    return null;
  }
  if (!data) return null;
  return { payload: data.payload, collectedAt: data.collected_at as string };
}

// Fim do histórico do extrato: a página seguinte à última não existe e o gateway
// responde erro. A última página vem incompleta, então o tamanho da página
// anterior guardada no snapshot prova o fim e o painel recebe lista vazia em vez
// de falha. Sem prova (página anterior ausente ou vencida) o erro real segue.
async function beyondStatementEnd(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  page: number,
  pageSize: number,
): Promise<boolean> {
  if (page <= 1) return false;
  const resource = page === 2 ? 'wallet_flow_list' : `wallet_flow_list:p${page - 1}`;
  const { data, error } = await supabase
    .from('lalamove_uapi_snapshot')
    .select('payload')
    .eq('resource', resource)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error) {
    logger.error(`Snapshot ${resource} indisponível:`, error);
    return false;
  }
  return isBeyondHistory(statementItems(data?.payload), pageSize);
}

// Página do extrato montada pela identidade do lançamento já coletado: a chave
// não depende da posição, então a página não repete nem pula lançamento na
// fronteira entre a janela recente e o histórico congelado. Devolve null — e a
// edge segue pelo snapshot — quando a faixa pedida ainda não está coberta pela
// coleta. Página incompleta também devolve null: página curta é a única prova de
// fim do histórico, então ela continua vindo do snapshot.
async function statementPageFromItems(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  page: number,
  pageSize: number,
): Promise<unknown | null> {
  const { from, to } = statementPageRange(page, pageSize);
  const { data, error } = await supabase
    .from('lalamove_uapi_statement_item')
    .select('payload')
    .order('occurred_at_local', { ascending: false })
    .order('item_key', { ascending: false })
    .range(from, to);

  // PGRST103 = faixa pedida depois do último lançamento coletado; é o fluxo
  // esperado da última página e não é falha.
  if (error) {
    if (error.code !== 'PGRST103') logger.error('Lançamentos do extrato indisponíveis:', error);
    return null;
  }
  if (!data || data.length < pageSize) return null;
  return buildStatementPage((data as { payload: StatementItem }[]).map((row) => row.payload));
}

// ========== UAPI Actions ==========

// List orders with cursor pagination
async function listOrders(
  token: string,
  args: { limit?: number; last_id?: string; order_statuses?: number[] }
) {
  return uapiRequest('order_list_new', token, {
    limit: args.limit || 20,
    last_id: args.last_id || '',
    ...(args.order_statuses && { order_statuses: args.order_statuses }),
  });
}

// Get order detail
async function getOrderDetail(token: string, orderUuid: string) {
  return uapiRequest('order_detail', token, {
    order_uuid: orderUuid,
    interest_id: 0,
    daylight_zone: 'America/Sao_Paulo',
  });
}

// Get order status
async function getOrderStatus(token: string, orderUuid: string) {
  return uapiRequest('order_status', token, {
    order_uuid: orderUuid,
    find_drivers: 0,
    send_type: 0,
  });
}

// Search orders
async function searchOrders(
  token: string,
  args: { search_order_display_id?: string; order_statuses?: number[]; start_datetime?: string; end_datetime?: string }
) {
  return uapiRequest('order_search', token, args);
}

// Get wallet balance
async function getWalletBalance(token: string) {
  return uapiRequest('wallet_balance', token, { city_id: parseInt(CITY_ID) });
}

// Get wallet transactions
async function getWalletTransactions(
  token: string,
  args: { start_time?: string; end_time?: string; page_no?: number; page_size?: number }
) {
  return uapiRequest('wallet_flow_list', token, {
    trans_type: 1,
    page_no: args.page_no || 1,
    page_size: args.page_size || 20,
    ...(args.start_time && { start_time: args.start_time }),
    ...(args.end_time && { end_time: args.end_time }),
  });
}

// Get fleet (favorites or blocked)
async function getFleet(
  token: string,
  args: { fleet_type_code: number; page_no?: number; page_size?: number; search?: string }
) {
  return uapiRequest('get_fleet', token, {
    fleet_type_code: args.fleet_type_code,
    page_no: args.page_no || 1,
    page_size: args.page_size || 50,
    ...(args.search && { search: args.search }),
  });
}

// Add/remove favorite driver
async function manageFavoriteDriver(token: string, driverFid: string, action: 'add' | 'remove') {
  const method = action === 'add' ? 'fleet_add_favorite_web' : 'fleet_del_favorite_web';
  return uapiRequest(method, token, { driver_fid: driverFid });
}

// Block/unblock driver
async function manageBlockedDriver(token: string, driverFid: string, action: 'block' | 'unblock') {
  const method = action === 'block' ? 'fleet_add_ban' : 'fleet_del_ban';
  return uapiRequest(method, token, { driver_fid: driverFid });
}

// Rate driver
async function rateDriver(
  token: string,
  args: { order_uuid: string; driver_fid: string; rating: number; comment_ids?: number[]; custom_comment?: string }
) {
  return uapiRequest('user_rating', token, {
    order_uuid: args.order_uuid,
    driver_fid: args.driver_fid,
    rating: args.rating,
    comment_ids: args.comment_ids || [],
    custom_comment: args.custom_comment || '',
    op_to_driver: 0,
    msg: '',
  });
}

// Get user info
async function getUserInfo(token: string) {
  return uapiRequest('get_user_info', token, {});
}

// Get corporate info
async function getCorporateInfo(token: string) {
  return uapiRequest('get_corporate', token, {});
}

// Get city info with vehicles and pricing
async function getCityInfo(token: string) {
  return uapiRequest('city_info', token, {
    city_id: parseInt(CITY_ID),
    fetch_spec_req: 1,
    fetch_vehicle_std: 1,
    fetch_vehicle_price: 1,
    revision: parseInt(appRevision(), 10),
  });
}

// Download receipt
async function downloadReceipt(token: string, orderUuid: string) {
  return uapiRequest('download_pdf_receipt', token, {
    order_uuid: orderUuid,
    type: 'order',
  });
}

// Get coupon list
async function getCoupons(
  token: string,
  args: { page_no?: number; page_size?: number; search?: string[] }
) {
  return uapiRequest('coupon_list_web', token, {
    page_no: args.page_no || 1,
    page_size: args.page_size || 20,
    ...(args.search && { search: args.search }),
  });
}

// Exchange coupon
async function exchangeCoupon(token: string, code: string) {
  return uapiRequest('coupon_exchange_web', token, { exchange_code: code });
}

// Get last order
async function getLastOrder(token: string) {
  return uapiRequest('get_laster_order', token, {});
}

// Cancel order (UAPI)
async function cancelOrderUapi(
  token: string,
  args: { order_uuid: string; reason?: string; reason_id?: number }
) {
  return uapiRequest('order_cancel', token, {
    order_uuid: args.order_uuid,
    reason: args.reason || '',
    reason_id: args.reason_id || 0,
    order_status: 0,
    cancellation_fee_fen: 0,
  });
}

// Get cancellation eligibility
async function getCancelEligibility(token: string, orderUuid: string) {
  return uapiRequest('order_cancellation_eligibility', token, { order_uuid: orderUuid });
}

// Bulk import: percorre todas as páginas da UAPI e grava em lalamove_orders.
//
// C-009: o upsert por lalamove_id reescrevia TODAS as colunas. Pedido já
// criado pelo fluxo normal (endereço, cliente, status corretos) voltava para
// "N/A"/"Importado UAPI" quando a UAPI não trazia `addr_info`, e o mapa
// numérico de 4 estados rebaixava PICKED_UP/DELIVERING para PENDING.
// Regras agora:
//  - pedido existente: só atualiza custo e metadados, nunca endereço/cliente,
//    e só mexe no status quando a UAPI realmente informa um estado mapeado;
//  - status nunca regride (mesma ordem de ORDER_STATUS_RANK do front);
//  - o retorno de cada operação é checado — supabase-js devolve `error` em vez
//    de lançar, então o try/catch sozinho contava falha como importado.
// deno-lint-ignore no-explicit-any
async function bulkImportOrders(
  supabase: any,
  token: string,
  args: { maxPages?: number; pageSize?: number; cursor?: unknown; sessionId?: string | null }
): Promise<{
  totalImported: number;
  totalUpdated: number;
  totalPages: number;
  errors: string[];
  concluido: boolean;
  lastId: string;
  reimportacaoCompleta: boolean;
}> {
  // O histórico tem ~7.740 pedidos (≈387 páginas de 20). `maxPages` fixo em 10
  // parava em 200 e, sem cursor, o ciclo seguinte recomeçava do início e
  // reescrevia o mesmo trecho, sem nunca chegar ao fim.
  const maxPages = args.maxPages || MAX_PAGES_PADRAO;
  const pageSize = args.pageSize || 20;
  const cursorAnterior = lerCursor(args.cursor);
  const inicio = iniciarCiclo(cursorAnterior);
  let lastId = inicio.lastId;
  let totalImported = 0;
  let totalUpdated = 0;
  let totalPages = 0;
  let concluido = false;
  const errors: string[] = [];

  for (let page = 0; page < maxPages; page++) {
    const result = await listOrders(token, { limit: pageSize, last_id: lastId });
    totalPages++;

    if (result.ret !== 0) {
      errors.push(`Page ${page + 1}: ret=${result.ret} ${result.msg || ''}`);
      break;
    }

    const data = result.data as Record<string, unknown>;
    const orders = data.order_base_info as Array<Record<string, unknown>> | undefined;

    if (!orders || orders.length === 0) break;

    for (const order of orders) {
      try {
        const lalamoveId =
          (order.order_uuid as string) || (order.order_display_id_str as string) || '';
        if (!lalamoveId) {
          errors.push(`Order sem identificador: ${JSON.stringify(order).slice(0, 120)}`);
          continue;
        }

        const statusUapi = UAPI_STATUS_PARA_LOCAL[order.order_status as number];
        const totalCost = ((order.final_price_fen as number) || 0) / 100;
        // Relatório por veículo dependia disso: sem service_type o pedido
        // histórico entrava como "sem tipo" e o total por veículo não fechava.
        const serviceType = serviceTypeDoVeiculo(order.order_vehicle_id as number | string | undefined);
        const metadata = {
          source: 'uapi_import',
          uapi_order_status: order.order_status,
          vehicle_name: order.order_vehicle_name,
          vehicle_id: order.order_vehicle_id,
          pay_type: order.pay_type,
          display_id: order.order_display_id_str,
          created_at_uapi: order.order_create_time,
        };

        // Endereços só entram quando a UAPI manda waypoints de verdade.
        const waypoints = order.addr_info as Array<Record<string, unknown>> | undefined;
        const pickupAddress = waypoints?.length ? (waypoints[0]?.addr as string) || '' : '';
        const deliveryAddress = waypoints && waypoints.length > 1
          ? (waypoints[waypoints.length - 1]?.addr as string) || ''
          : '';
        const customerName = waypoints && waypoints.length > 1
          ? (waypoints[waypoints.length - 1]?.contacts_name as string) || ''
          : '';

        const { data: existente, error: erroBusca } = await supabase
          .from('lalamove_orders')
          .select('id, status')
          .eq('lalamove_id', lalamoveId)
          .maybeSingle();

        if (erroBusca) {
          errors.push(`Order ${lalamoveId}: falha ao consultar (${erroBusca.message})`);
          continue;
        }

        if (existente) {
          // Só avança; nunca regride nem sobrescreve estado terminal.
          const avanco = statusPodeAvancar(
            existente.status as string | null,
            order.order_status as number | undefined,
          );

          const { error: erroUpdate } = await supabase
            .from('lalamove_orders')
            .update({
              total_cost: totalCost,
              metadata,
              ...(serviceType ? { service_type: serviceType } : {}),
              updated_at: new Date().toISOString(),
              ...(avanco.avanca ? { status: avanco.status } : {}),
            })
            .eq('id', existente.id);

          if (erroUpdate) {
            errors.push(`Order ${lalamoveId}: falha ao atualizar (${erroUpdate.message})`);
            continue;
          }
          totalUpdated++;
          continue;
        }

        const { error: erroInsert } = await supabase
          .from('lalamove_orders')
          .insert({
            lalamove_id: lalamoveId,
            status: statusUapi ?? 'PENDING',
            total_cost: totalCost,
            currency: 'BRL',
            pickup_address: pickupAddress || null,
            delivery_address: deliveryAddress || null,
            customer_name: customerName || null,
            updated_at: new Date().toISOString(),
            metadata,
            source: 'uapi_import',
            ...(serviceType ? { service_type: serviceType } : {}),
          });

        if (erroInsert) {
          errors.push(`Order ${lalamoveId}: falha ao inserir (${erroInsert.message})`);
          continue;
        }
        totalImported++;
      } catch (e) {
        errors.push(`Order ${order.order_uuid}: ${e instanceof Error ? e.message : 'Unknown error'}`);
      }
    }

    // Fim do histórico ou cursor que não anda: encerra em vez de girar em falso.
    const passo = proximoCursor(lastId, {
      is_end: data.is_end as number | undefined,
      last_id: data.last_id as string | undefined,
    });
    if (!passo.continuar) {
      concluido = String(data.is_end ?? '0') === '1';
      break;
    }
    lastId = passo.proximoLastId;

    // Rate limit respect
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // Guarda o cursor para o próximo ciclo continuar de onde este parou — é o que
  // permite cobrir 7.740 pedidos em várias execuções sem recomeçar do zero.
  if (args.sessionId) {
    const cursor = montarCursor({
      lastId,
      totalImported: (cursorAnterior?.totalImported ?? 0) + totalImported,
      totalUpdated: (cursorAnterior?.totalUpdated ?? 0) + totalUpdated,
      totalPages: (cursorAnterior?.totalPages ?? 0) + totalPages,
      concluido,
    });
    const { error: erroCursor } = await supabase
      .from('lalamove_uapi_sessions')
      .update({ cursor_import: cursor, updated_at: new Date().toISOString() })
      .eq('id', args.sessionId);
    if (erroCursor) errors.push(`Cursor: falha ao gravar (${erroCursor.message})`);
  }

  return {
    totalImported,
    totalUpdated,
    totalPages,
    errors,
    concluido,
    lastId,
    reimportacaoCompleta: inicio.reimportacaoCompleta,
  };
}

// ========== Main Handler ==========
serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "lalamove-uapi");
  if (contractRes) return contractRes;
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    // Contrato de entrada (422 no formato único + versão v1/v2). `action` vem
    // da query OU do corpo (a query tem precedência, como antes), por isso o
    // contrato é validado sobre o input MESCLADO, não sobre o corpo cru.
    const contractVersion = resolveContractVersion(req);
    trackContractUsage('lalamove-uapi', contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));

    const url = new URL(req.url);
    const rawBody = (parsedBody.value ?? {}) as Record<string, unknown>;
    const action = url.searchParams.get('action') || (rawBody.action as string | undefined) || null;
    const contract = validateContract(
      getSchema('lalamove-uapi', contractVersion),
      { ...rawBody, ...(action ? { action } : {}) },
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));

    // deno-lint-ignore no-explicit-any
    const body: any = (({ action: _a, ...rest }: Record<string, unknown>) => rest)(
      contract.data as Record<string, unknown>,
    );

    // Status da sessão: alimenta os cards de conexão do painel sem chamar a
    // UAPI nem consumir rate limit. Devolve apenas metadados — o token sai
    // mascarado e nunca completo.
    if (action === 'status') {
      // Qualquer perfil autenticado pode saber SE existe sessão ativa (o card do
      // painel é para a operação toda). Os metadados da credencial — token
      // mascarado, user_fid, cidade, datas — só para admin, que é quem acessa
      // /settings/uapi e o `token-status`. Antes a resposta completa vazava para
      // viewer/operator.
      const adminCheck = await requireRole(req, ['admin'], corsFor(req));
      const isAdmin = !adminCheck.error;
      if (!isAdmin) {
        const anyRoleCheck = await requireRole(
          req,
          ['admin', 'manager', 'operator', 'viewer'],
          corsFor(req),
        );
        if (anyRoleCheck.error) return anyRoleCheck.error;
      }

      const { data: sessions } = await supabase
        .from('lalamove_uapi_sessions')
        .select('access_token, refresh_token, user_fid, city_id, refresh_method, token_obtained_at, token_expires_at, last_refreshed_at')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1);

      const session = sessions?.[0];
      const token = typeof session?.access_token === 'string' ? session.access_token : '';
      // Saúde da sessão = evidência recente de uso aceito, não `token_expires_at`
      // (que é só a estimativa de 24 h da última renovação). O token continua
      // aceito bem depois disso enquanto o perfil do navegador o mantiver.
      const health = evaluateSessionHealth(session);
      const active = !!session && health.recentlyVerified;
      const autoRenewal = health.autoRenewal;

      return new Response(
        JSON.stringify({
          ok: active,
          session: {
            is_active: active,
            token_preview: isAdmin && token ? `${token.slice(0, 6)}…${token.slice(-4)}` : null,
            user_fid: isAdmin ? (session?.user_fid ?? null) : null,
            city_id: isAdmin ? (session?.city_id ?? null) : null,
            refresh_method: isAdmin ? (session?.refresh_method ?? null) : null,
            token_obtained_at: isAdmin ? (session?.token_obtained_at ?? null) : null,
            token_expires_at: isAdmin ? (session?.token_expires_at ?? null) : null,
            last_refreshed_at: isAdmin ? (session?.last_refreshed_at ?? null) : null,
            last_verified_at: isAdmin ? health.lastVerifiedAt : null,
            auto_renewal: autoRenewal,
          },
        }),
        { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } },
      );
    }

    // Special action: set initial token — requer role admin para evitar que
    // qualquer usuário autenticado sobrescreva a sessão UAPI ativa.
    if (action === 'set-token') {
      const adminCheck = await requireRole(req, ['admin'], corsFor(req));
      if (adminCheck.error) return adminCheck.error;

      const mfaCheck = await requireMfaElevation(req);
      if (mfaCheck.error) return mfaCheck.error;

      if (!body.access_token || !body.refresh_token) {
        return new Response(
          JSON.stringify({ error: 'access_token and refresh_token are required' }),
          { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
        );
      }

      // Insere a sessão nova ANTES de desativar as antigas: se o insert falhar, a
      // sessão que estava funcionando continua ativa. Antes a desativação vinha
      // primeiro e uma falha no insert deixava o painel sem sessão alguma.
      const { data: inserted, error } = await supabase
        .from('lalamove_uapi_sessions')
        .insert({
          access_token: body.access_token,
          refresh_token: body.refresh_token,
          user_fid: body.user_fid || null,
          ep_role: body.ep_role || 1,
          city_id: body.city_id || parseInt(CITY_ID),
          token_obtained_at: new Date().toISOString(),
          token_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          refresh_method: 'manual',
          is_active: true,
        })
        .select('id')
        .single();

      if (error) {
        // Etapa 36: `error.message` do PostgREST pode citar coluna/constraint —
        // fica no console, não na resposta.
        console.error('lalamove-uapi: falha ao gravar token', error);
        return jsonResponse(
          { error: 'Failed to save token' },
          500,
          { ...corsFor(req), 'Content-Type': 'application/json' },
          resolveContractVersion(req),
        );
      }

      await supabase
        .from('lalamove_uapi_sessions')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('is_active', true)
        .neq('id', inserted.id);

      return new Response(
        JSON.stringify({ success: true, message: 'UAPI session token saved' }),
        { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
      );
    }

    // Special action: token status — protegido por admin para não expor metadados do token
    if (action === 'token-status') {
      const adminCheck = await requireRole(req, ['admin'], corsFor(req));
      if (adminCheck.error) return adminCheck.error;
      const { data: session } = await supabase.rpc('get_active_uapi_token');
      if (!session || session.length === 0) {
        return new Response(
          JSON.stringify({ hasToken: false, message: 'No active UAPI session. Use set-token action first.' }),
          { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
        );
      }
      const s = session[0];
      return new Response(
        JSON.stringify({
          hasToken: true,
          userFid: s.user_fid,
          tokenAgeHours: parseFloat(parseFloat(s.token_age_hours).toFixed(1)),
          needsRefresh: s.needs_refresh,
          maxAgeHours: 24,
        }),
        { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
      );
    }

    // As chaves da API v3 são secrets do projeto, lidos no cold start de
    // `lalamove-api`: nenhuma escrita em banco as usaria. A tela só mostra se
    // estão configuradas; a troca é feita nos secrets do projeto.
    if (action === 'v3-keys-status') {
      const adminCheck = await requireRole(req, ['admin'], corsFor(req));
      if (adminCheck.error) return adminCheck.error;

      return new Response(
        JSON.stringify({
          configured: Boolean(LALAMOVE_V3_API_KEY && LALAMOVE_V3_API_SECRET),
          apiKeyPreview: LALAMOVE_V3_API_KEY
            ? `${LALAMOVE_V3_API_KEY.slice(0, 6)}…${LALAMOVE_V3_API_KEY.slice(-4)}`
            : null,
        }),
        { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } },
      );
    }

    // All other actions need an active token
    const tokenData = await getActiveToken(supabase);
    if (!tokenData) {
      return new Response(
        JSON.stringify({ 
          error: 'No active UAPI session',
          message: 'Configure a UAPI session token first using action: set-token',
          actions: ['set-token', 'token-status'],
        }),
        { status: 401, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
      );
    }

    const { accessToken, wasRefreshed } = tokenData;
    // AI-1.6: reaproveita o aparelho da sessao; se ela ainda nao tem, grava o
    // id para os proximos logins da UAPI (o portal passa a ver um aparelho so).
    deviceIdDaSessao = tokenData.deviceId ?? generateDeviceId();
    if (!tokenData.deviceId) {
      const { error: errDevice } = await supabase
        .from('lalamove_uapi_sessions')
        .update({ device_id: deviceIdDaSessao })
        .eq('is_active', true);
      if (errDevice) logger.warn('Nao consegui gravar device_id na sessao UAPI', errDevice);
    }
    let result: { ret: number; data?: unknown; msg?: string };

    switch (action) {
      // --- Orders ---
      case 'list-orders':
        result = await listOrders(accessToken, body);
        break;

      case 'order-detail':
        if (!body.order_uuid) {
          return new Response(
            JSON.stringify({ error: 'order_uuid is required' }),
            { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
          );
        }
        result = await getOrderDetail(accessToken, body.order_uuid);
        break;

      case 'order-status':
        if (!body.order_uuid) {
          return new Response(
            JSON.stringify({ error: 'order_uuid is required' }),
            { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
          );
        }
        result = await getOrderStatus(accessToken, body.order_uuid);
        break;

      case 'search-orders':
        result = await searchOrders(accessToken, body);
        break;

      case 'cancel-order':
        if (!body.order_uuid) {
          return new Response(
            JSON.stringify({ error: 'order_uuid is required' }),
            { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
          );
        }
        result = await cancelOrderUapi(accessToken, body);
        break;

      case 'cancel-eligibility':
        if (!body.order_uuid) {
          return new Response(
            JSON.stringify({ error: 'order_uuid is required' }),
            { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
          );
        }
        result = await getCancelEligibility(accessToken, body.order_uuid);
        break;

      case 'last-order':
        result = await getLastOrder(accessToken);
        break;

      // --- Wallet ---
      case 'wallet-balance':
        result = await getWalletBalance(accessToken);
        break;

      case 'wallet-transactions':
        result = await getWalletTransactions(accessToken, body);
        break;

      // --- Fleet ---
      case 'fleet-favorites':
        result = await getFleet(accessToken, { fleet_type_code: 1, ...body });
        break;

      case 'fleet-blocked':
        result = await getFleet(accessToken, { fleet_type_code: 2, ...body });
        break;

      case 'favorite-driver': {
        // B-EDGE-04: gerir a frota (favoritar e bloquear motorista) muda quem a
        // operacao pode escalar. O `lalamove-api` ja exige manager para trocar
        // motorista e cobrar taxa; aqui a porta estava aberta a qualquer conta
        // logada — um viewer bloqueava o motorista de todo mundo.
        const gateFrota = await requireRole(req, ['admin', 'manager'], corsFor(req));
        if (gateFrota.error) return gateFrota.error;
        if (!body.driver_fid || !body.driver_action) {
          return new Response(
            JSON.stringify({ error: 'driver_fid and driver_action (add/remove) are required' }),
            { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
          );
        }
        // B-EDGE-04: a fila executa no coletor; aqui so marcamos sucesso.
        result = { ret: 0 } as { ret: number; data?: unknown; msg?: string };
        break;
      }

      case 'block-driver': {
        const gateBloqueio = await requireRole(req, ['admin', 'manager'], corsFor(req));
        if (gateBloqueio.error) return gateBloqueio.error;
        if (!body.driver_fid || !body.driver_action) {
          return new Response(
            JSON.stringify({ error: 'driver_fid and driver_action (block/unblock) are required' }),
            { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
          );
        }
        result = { ret: 0 } as { ret: number; data?: unknown; msg?: string };
        break;
      }

      // --- Driver Rating ---
      case 'rate-driver':
        if (!body.order_uuid || !body.driver_fid || body.rating === undefined) {
          return new Response(
            JSON.stringify({ error: 'order_uuid, driver_fid, and rating are required' }),
            { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
          );
        }
        result = { ret: 0 } as { ret: number; data?: unknown; msg?: string };
        break;

      // --- User & Account ---
      case 'user-info':
        result = await getUserInfo(accessToken);
        break;

      case 'corporate-info':
        result = await getCorporateInfo(accessToken);
        break;

      case 'city-info':
        result = await getCityInfo(accessToken);
        break;

      // --- Receipts ---
      case 'download-receipt':
        if (!body.order_uuid) {
          return new Response(
            JSON.stringify({ error: 'order_uuid is required' }),
            { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
          );
        }
        result = await downloadReceipt(accessToken, body.order_uuid);
        break;

      // --- Coupons ---
      case 'coupons':
        result = await getCoupons(accessToken, body);
        break;

      case 'exchange-coupon':
        if (!body.code) {
          return new Response(
            JSON.stringify({ error: 'code is required' }),
            { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
          );
        }
        result = { ret: 0 } as { ret: number; data?: unknown; msg?: string };
        break;

      // --- Bulk Import ---
      case 'bulk-import': {
        // C-009: sobrescrevia pedidos em lote com a service_role e nenhuma
        // checagem — qualquer usuário autenticado reescrevia a base.
        const adminCheck = await requireRole(req, ['admin'], corsFor(req));
        if (adminCheck.error) return adminCheck.error;

        // Cursor e id da sessão ativa: é nela que o progresso do histórico fica
        // guardado (a RPC `get_active_uapi_token` não devolve o `id`).
        const { data: sessaoAtiva, error: erroSessao } = await supabase
          .from('lalamove_uapi_sessions')
          .select('id, cursor_import')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (erroSessao) {
          logger.error('Falha ao ler a sessão UAPI para o bulk-import:', erroSessao);
          return new Response(
            JSON.stringify({ error: 'Falha ao ler a sessão UAPI' }),
            { status: 500, headers: { ...corsFor(req), 'Content-Type': 'application/json' } },
          );
        }

        const importResult = await bulkImportOrders(supabase, accessToken, {
          ...body,
          cursor: sessaoAtiva?.cursor_import ?? null,
          sessionId: sessaoAtiva?.id ?? null,
        });
        return new Response(
          JSON.stringify({ success: true, ...importResult, tokenRefreshed: wasRefreshed }),
          { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
        );
      }

      // --- Force Token Refresh ---
      case 'refresh-token': {
        // AI-B8: a renovacao saiu desta edge. A chamada direta ao gateway
        // responde `ret 10010 "Gateway signature error"` fora de uma pagina de
        // web.lalamove.com, com ou sem refresh_token — nunca funcionou aqui.
        // O dono unico passou a ser `lalamove-token-refresh` (que chama o
        // coletor). A acao fica como ponte: invoca o worker com service_role e
        // devolve o resultado dele, em vez de tentar sozinha e falhar.
        //
        // A guarda de admin continua: forcava a renovacao da UNICA sessao UAPI
        // e, quando a renovacao funcionava, derrubava o token de todos.
        const adminCheck = await requireRole(req, ['admin'], corsFor(req));
        if (adminCheck.error) return adminCheck.error;

        const workerUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/lalamove-token-refresh`;
        try {
          const workerRes = await fetchComTimeout(workerUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
            },
            body: JSON.stringify({ force: true }),
            signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS),
          });
          const workerBody = await workerRes.json().catch(() => null);
          return new Response(
            JSON.stringify({
              success: workerRes.ok && (workerBody?.refreshed === true || workerBody?.ok === true),
              via: 'lalamove-token-refresh',
              worker: workerBody,
              message: workerRes.ok && workerBody?.refreshed === true
                ? 'Token renovado'
                : 'Renovacao nao ocorreu agora. Veja `worker.reason` — normalmente depende do coletor.',
            }),
            { status: workerRes.ok ? 200 : 502, headers: { ...corsFor(req), 'Content-Type': 'application/json' } },
          );
        } catch (err) {
          logger.error('Falha ao invocar lalamove-token-refresh:', err);
          return new Response(
            JSON.stringify({ success: false, error: 'Falha ao invocar o worker de renovacao' }),
            { status: 502, headers: { ...corsFor(req), 'Content-Type': 'application/json' } },
          );
        }
      }

      default:
        return new Response(
          JSON.stringify({
            error: 'Invalid action',
            availableActions: [
              'set-token', 'token-status', 'refresh-token', 'v3-keys-status',
              'list-orders', 'order-detail', 'order-status', 'search-orders',
              'cancel-order', 'cancel-eligibility', 'last-order',
              'wallet-balance', 'wallet-transactions',
              'fleet-favorites', 'fleet-blocked', 'favorite-driver', 'block-driver',
              'rate-driver', 'user-info', 'corporate-info', 'city-info',
              'download-receipt', 'coupons', 'exchange-coupon',
              'bulk-import',
            ],
          }),
          { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
        );
    }

    // Gateway assinado nao aceita chamada de servidor (ret 10010): serve o
    // ultimo snapshot do navegador, se houver coleta fresca. Cada recurso tem
    // chave propria (pagina, cursor ou pedido do recibo); pedido sem coleta
    // correspondente continua recebendo o erro real do gateway.
    let snapshotCollectedAt: string | null = null;
    let endOfHistory = false;
    let servedFromItems = false;
    if (result.ret !== 0 && action) {
      const resource = SNAPSHOT_ACTIONS[action]?.(body);
      if (action === 'wallet-transactions') {
        // A tabela de lançamentos não tem TTL próprio: só serve com a janela
        // recente fresca, senão o operador exportaria extrato vencido sem aviso.
        const recent = await loadSnapshot(supabase, 'wallet_flow_list');
        if (recent) {
          const itemsPage = await statementPageFromItems(
            supabase,
            Number(body.page_no ?? 1),
            Number(body.page_size) || STATEMENT_PAGE_SIZE,
          );
          if (itemsPage) {
            result = itemsPage as { ret: number; data?: unknown; msg?: string };
            servedFromItems = true;
          }
        }
      }
      if (resource && !servedFromItems) {
        const snapshot = await loadSnapshot(supabase, resource);
        if (snapshot) {
          result = snapshot.payload as { ret: number; data?: unknown; msg?: string };
          snapshotCollectedAt = snapshot.collectedAt;
        } else if (
          action === 'wallet-transactions' &&
          (await beyondStatementEnd(
            supabase,
            Number(body.page_no ?? 1),
            Number(body.page_size) || STATEMENT_PAGE_SIZE,
          ))
        ) {
          result = EMPTY_STATEMENT_PAGE as { ret: number; data?: unknown; msg?: string };
          endOfHistory = true;
        }
      }
    }

    // B-EDGE-04: escrita da UAPI nao sai daqui — o gateway assinado recusa
    // chamada de servidor (ret 10010). Fica na fila para o coletor executar
    // dentro da pagina autenticada. Item 753: a chamada acima sempre volta com
    // ret != 0 (o servidor nao consegue escrever), entao a fila nao pode
    // depender de `ret === 0` — era isso que fazia o botao sempre dar erro.
    if (action && vaiParaFila(action)) {
      const pedido = resolverEscrita(action, body);
      if (!pedido) {
        return new Response(
          JSON.stringify({ error: `payload incompleto para ${action}` }),
          { status: 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
        );
      }
      const { data: naFila, error: erroFila } = await enfileirarEscrita(
        supabase,
        pedido,
        String(
          decodeJwtPayload((req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, ''))?.sub ?? '',
        ) || null,
      );
      if (erroFila || !naFila) {
        logger.error(`Fila de escrita ${action} indisponivel:`, erroFila ?? 'sem id');
        return new Response(
          JSON.stringify({ error: 'Nao foi possivel registrar o pedido' }),
          { status: 500, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
        );
      }
      result = {
        ret: 0,
        msg: 'Pedido registrado',
        data: { queued: true, queue_id: naFila.id, action },
      } as { ret: number; data?: unknown; msg?: string };
    }

    return new Response(
      JSON.stringify({
        ...result,
        _meta: {
          tokenRefreshed: wasRefreshed,
          servedFromSnapshot: snapshotCollectedAt !== null,
          ...(snapshotCollectedAt && { snapshotCollectedAt }),
          ...(servedFromItems && { servedFromItems: true }),
          ...(endOfHistory && { endOfHistory: true }),
        },
      }),
      { status: result.ret === 0 ? 200 : 400, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    // B-EDGE-24: so a mensagem — o objeto pode carregar payload e sessao.
    logger.error('UAPI Error:', error instanceof Error ? error.message : String(error));
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
    );
  }
});
