/**
 * B-EDGE-04 (relacionado a AI-4.3r): as acoes de ESCRITA da UAPI nao podem sair
 * da edge.
 *
 * O gateway `br-uapi.lalamove.com` e assinado: fora de uma pagina de
 * web.lalamove.com ele responde `ret 10010 "Gateway signature error"`, com ou
 * sem token valido. Por isso as leituras ja viraram snapshot coletado no
 * navegador (scripts/uapi-collector) e a edge serve o ultimo snapshot. As
 * escritas — favoritar motorista, bloquear motorista, avaliar motorista e
 * resgatar cupom — nao tem snapshot: chamadas daqui, devolviam 10010 em 100%
 * dos cliques, entao o botao da tela mentia sempre.
 *
 * A escrita passa a ser PEDIDA, nao executada: a edge valida o papel (o gate
 * continua no `index.ts`) e grava a intencao em `lalamove_uapi_write_queue`. O
 * coletor, que ja roda numa pagina autenticada a cada 30 min, drena a fila e
 * grava o resultado do gateway. A resposta imediata para a tela e `queued`.
 */

/** Acao da edge -> metodo do gateway e argumentos. */
export type PedidoDeEscrita = {
  action: string;
  uapi_method: string;
  uapi_args: Record<string, unknown>;
};

export type EscritaEnfileiravel = {
  id: number;
  action: string;
};

const FAVORITAR = 'fleet_add_favorite_web';
const DESFAVORITAR = 'fleet_del_favorite_web';
const BLOQUEAR = 'fleet_add_ban';
const DESBLOQUEAR = 'fleet_del_ban';

/**
 * Traduz a acao da edge no par (metodo, argumentos) do gateway.
 *
 * Devolve `null` quando os campos obrigatorios faltam — quem chama ja responde
 * 400 antes, mas o modulo nao confia nisso.
 */
export function resolverEscrita(
  action: string,
  body: Record<string, unknown>,
): PedidoDeEscrita | null {
  switch (action) {
    case 'favorite-driver': {
      const fid = String(body.driver_fid ?? '').trim();
      const verbo = String(body.driver_action ?? '').trim();
      if (!fid || (verbo !== 'add' && verbo !== 'remove')) return null;
      return {
        action,
        uapi_method: verbo === 'add' ? FAVORITAR : DESFAVORITAR,
        uapi_args: { driver_fid: fid },
      };
    }
    case 'block-driver': {
      const fid = String(body.driver_fid ?? '').trim();
      const verbo = String(body.driver_action ?? '').trim();
      if (!fid || (verbo !== 'block' && verbo !== 'unblock')) return null;
      return {
        action,
        uapi_method: verbo === 'block' ? BLOQUEAR : DESBLOQUEAR,
        uapi_args: { driver_fid: fid },
      };
    }
    case 'rate-driver': {
      const orderUuid = String(body.order_uuid ?? '').trim();
      const fid = String(body.driver_fid ?? '').trim();
      const nota = Number(body.rating);
      if (!orderUuid || !fid || !Number.isFinite(nota)) return null;
      return {
        action,
        uapi_method: 'user_rating',
        uapi_args: {
          order_uuid: orderUuid,
          driver_fid: fid,
          rating: nota,
          comment_ids: Array.isArray(body.comment_ids) ? body.comment_ids : [],
          custom_comment: String(body.custom_comment ?? ''),
          op_to_driver: 0,
          msg: '',
        },
      };
    }
    case 'exchange-coupon': {
      const code = String(body.code ?? '').trim();
      if (!code) return null;
      return {
        action,
        uapi_method: 'coupon_exchange_web',
        uapi_args: { exchange_code: code },
      };
    }
    default:
      return null;
  }
}

/** Acoes que passam pela fila (as de escrita). */
export const ACOES_NA_FILA = [
  'favorite-driver',
  'block-driver',
  'rate-driver',
  'exchange-coupon',
] as const;

export function vaiParaFila(action: string): boolean {
  return (ACOES_NA_FILA as readonly string[]).includes(action);
}

type Db = {
  from: (tabela: string) => {
    insert: (linha: Record<string, unknown>) => {
      select: (cols: string) => {
        single: () => PromiseLike<{
          data: EscritaEnfileiravel | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
};

/**
 * Grava o pedido na fila. Devolve o id para a tela acompanhar; `error` quando o
 * insert falha (a instrucao continua a vista do operador e a edge responde 500,
 * em vez de dizer que o pedido saiu).
 */
export async function enfileirarEscrita(
  db: Db,
  pedido: PedidoDeEscrita,
  requestedBy: string | null,
): Promise<{ data: EscritaEnfileiravel | null; error: string | null }> {
  const { data, error } = await db
    .from('lalamove_uapi_write_queue')
    .insert({
      action: pedido.action,
      uapi_method: pedido.uapi_method,
      uapi_args: pedido.uapi_args,
      requested_by: requestedBy,
    })
    .select('id, action')
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data ?? null, error: null };
}