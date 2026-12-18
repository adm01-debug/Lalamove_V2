/**
 * Tradução das ações do gateway para as edges que realmente existem.
 *
 * Histórico: o gateway nasceu como encaminhador para um proxy externo
 * (`LALAMOVE_UNIFIED_PROXY_URL` / `LALAMOVE_UAPI_PROXY_URL`). Esses 4 secrets
 * nunca foram configurados na produção (13 secrets no projeto, nenhum
 * `LALAMOVE_*_PROXY_*`), então toda chamada morria em
 * `Configuração ausente para o destino` com HTTP 500 e as telas de
 * Configurações/status/carteira ficavam quebradas.
 *
 * Em vez de depender de um proxy que não existe, cada ação passa a ser
 * atendida pelas edges `lalamove-api` (REST v3, HMAC) e `lalamove-uapi`
 * (sessão logada do portal), que estão em produção e verificadas.
 *
 * Este módulo é puro de propósito: a tabela é testável sem rede.
 */

export type GatewayTarget = 'unified' | 'uapi';

export interface RoutedCall {
  /** edge de destino, como em supabase/functions/<fn> */
  fn: 'lalamove-api' | 'lalamove-uapi';
  /** action que a edge de destino entende */
  action: string;
  /** query string extra exigida pela edge de destino */
  query?: Record<string, string>;
  /** quando true, o corpo do chamador é repassado como está */
  passBody?: boolean;
}

/** Ação conhecida mas que não pode ser atendida sem o proxy externo. */
export interface UnsupportedCall {
  unsupported: true;
  reason: string;
}

export type RouteResult = RoutedCall | UnsupportedCall | null;

export function isUnsupported(r: RouteResult): r is UnsupportedCall {
  return !!r && (r as UnsupportedCall).unsupported === true;
}

/**
 * `params` do chamador vira query da edge de destino. Alguns nomes mudam
 * (`order_id` → `orderId`), porque as edges usam camelCase.
 */
const PARAM_ALIASES: Record<string, string> = {
  order_id: 'orderId',
  driver_id: 'driverId',
  quotation_id: 'quotationId',
  http_method: 'httpMethod',
};

// Etapa 051: nomes que a propria montagem da URL usa. Se o chamador puder
// manda-los, `url.searchParams.set` substitui o valor roteado e a acao de
// destino deixa de ser a da lista branca — com `{"action":"cities","params":
// {"action":"set-webhook"}}` a telemetria registraria `cities` e a Lalamove
// receberia `set-webhook`. A defesa fica AQUI, no ponto que monta a URL, e nao
// numa lista negra no schema: a proxima chave reservada ja nasce protegida.
const CHAVES_RESERVADAS = new Set(['action', 'key']);

export function translateParams(params: Record<string, string> = {}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (typeof v !== 'string') continue;
    if (CHAVES_RESERVADAS.has(k)) continue;
    const nome = PARAM_ALIASES[k] ?? k;
    if (CHAVES_RESERVADAS.has(nome)) continue;
    out[nome] = v;
  }
  return out;
}

/**
 * Corpo que a edge de destino recebe quando o cliente manda paginação por
 * querystring (contrato `page`/`size`, ex.: `uapi.getOrders`).
 *
 * A UAPI pagina por cursor (`limit` + `last_id`), não por número de página:
 * `list-orders` precisa de `limit` e do `last_id` repassado, senão o
 * "carregar mais" reenvia a página 1 para sempre. As demais ações da UAPI
 * usam `page_no`/`page_size`.
 */
export function localBodyFor(
  action: string,
  params: Record<string, string> = {},
): Record<string, unknown> | undefined {
  const size = Number(params.size);
  const sizeValido = Number.isFinite(size) && size > 0;

  if (action === 'list-orders') {
    const cursor =
      typeof params.last_id === 'string' && params.last_id
        ? params.last_id
        : typeof params.cursor === 'string' && params.cursor
          ? params.cursor
          : '';
    if (!sizeValido && !cursor) return undefined;
    return {
      ...(sizeValido ? { limit: size } : {}),
      ...(cursor ? { last_id: cursor } : {}),
    };
  }

  const page = Number(params.page);
  const pageValida = Number.isFinite(page) && page > 0;
  if (!pageValida && !sizeValido) return undefined;
  return {
    ...(pageValida ? { page_no: page } : {}),
    ...(sizeValido ? { page_size: size } : {}),
  };
}

/**
 * Resolve a ação do gateway. Devolve `null` quando a ação é desconhecida.
 */
export function routeAction(target: GatewayTarget, action: string): RouteResult {
  // As ações de UAPI são aceitas em qualquer target: o cliente do front
  // (src/lib/lalamove-api.ts) manda tudo como "unified".
  switch (action) {
    // ── saúde ────────────────────────────────────────────────────────────
    case 'status':
      // O painel lê `{ ok, session }` daqui. Antes ia para `cities`, que devolve
      // a lista de cidades e nenhum status — daí os cards de conexão mostrarem
      // "Erro"/"Desconectado" com a API respondendo.
      return { fn: 'lalamove-uapi', action: 'status' };
    case 'test':
      return { fn: 'lalamove-api', action: 'cities' };

    // ── REST v3 ──────────────────────────────────────────────────────────
    case 'cities':
      return { fn: 'lalamove-api', action: 'cities' };
    case 'quote':
      return { fn: 'lalamove-api', action: 'quotation', passBody: true };
    case 'order_create':
      return { fn: 'lalamove-api', action: 'order', passBody: true };
    case 'order_get':
      return { fn: 'lalamove-api', action: 'get-order' };
    case 'order_cancel':
      return { fn: 'lalamove-api', action: 'cancel', passBody: true };
    case 'order_priority':
      return { fn: 'lalamove-api', action: 'priority-fee', passBody: true };
    case 'driver_location':
      return { fn: 'lalamove-api', action: 'get-driver' };

    // ── UAPI (sessão logada do portal) ───────────────────────────────────
    case 'user':
      return { fn: 'lalamove-uapi', action: 'user-info' };
    case 'wallet':
      return { fn: 'lalamove-uapi', action: 'wallet-balance' };
    case 'wallet_flow_list':
      return { fn: 'lalamove-uapi', action: 'wallet-transactions' };
    case 'vehicles':
    case 'service_areas':
      // o portal devolve veículos e áreas de serviço na mesma resposta
      return { fn: 'lalamove-uapi', action: 'city-info' };
    case 'refresh_token':
      return { fn: 'lalamove-uapi', action: 'refresh-token' };
    case 'orders':
      // uapi-proxy.ts (getOrders) manda page/size/last_id por querystring, GET
      // sem corpo. `localBodyFor` traduz para o corpo que a edge lê: na
      // listagem por cursor (`list-orders`) isso é `limit` + `last_id`.
      return { fn: 'lalamove-uapi', action: 'list-orders', passBody: true };

    // ── passagem genérica: só o proxy externo sabia fazer ────────────────
    case 'v3':
      return {
        unsupported: true,
        reason:
          'Passagem genérica para a API v3 não está disponível sem o proxy externo. ' +
          'Use uma ação nomeada (cities, quote, order_create, order_get, order_cancel, ' +
          'order_priority, driver_location) ou chame a edge lalamove-api direto.',
      };
    case 'uapi':
    case 'call':
      return {
        unsupported: true,
        reason:
          'Passagem genérica para a UAPI não está disponível sem o proxy externo. ' +
          'Use uma ação nomeada (user, wallet, wallet_flow_list, vehicles, service_areas, orders) ' +
          'ou chame a edge lalamove-uapi direto.',
      };

    // ── escrita de credencial: nunca pelo gateway ──────────────────────
    // A sessão UAPI (access + refresh) é gravável pela tela: vai para a edge
    // `lalamove-uapi` (ação `set-token`, exige admin + MFA). As chaves da API
    // v3 são secrets do projeto, lidos no cold start de `lalamove-api` — trocar
    // em requisição não teria efeito. Nomear a rota sancionada evita que a tela
    // fique presa num 501 sem explicação.
    case 'update_uapi_token':
    case 'update_token':
      return { fn: 'lalamove-uapi', action: 'set-token', passBody: true };
    case 'update_v3_keys':
      return {
        unsupported: true,
        reason:
          'As chaves da API v3 são secrets do projeto e valem no próximo deploy. ' +
          'A tela mostra se estão configuradas (ação v3-keys-status); a troca é ' +
          'feita pelos secrets do projeto.',
      };

    default:
      return null;
  }
}
