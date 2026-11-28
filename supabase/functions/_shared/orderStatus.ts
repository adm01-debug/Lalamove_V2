/**
 * Guarda de transicao de status de pedido (etapa 060 / C-016).
 *
 * `lalamove_orders.status` e o enum `order_status` (vocabulario interno); a
 * Lalamove fala a variante dela (`ASSIGNING_DRIVER`, `CANCELED`, ...). Este
 * modulo traduz as duas coisas e decide se um evento pode mudar o pedido.
 *
 * Espelha `ORDER_STATUS_RANK` / `TERMINAL_ORDER_STATUSES` de
 * `src/types/lalamove.ts` — duplicado aqui porque a edge roda em Deno e nao
 * importa de `src/`.
 */

/** Status internos, na ordem do fluxo feliz. Vale o que `order_status` aceita. */
export const RANK: Readonly<Record<string, number>> = {
  PENDING: 0,
  ON_GOING: 1,
  PICKED_UP: 2,
  COMPLETED: 4,
  CANCELLED: 4,
  REJECTED: 4,
  EXPIRED: 4,
};

/** Estados finais: nunca sao "regredidos" por um evento atrasado. */
export const TERMINAL: ReadonlySet<string> = new Set([
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
  'EXPIRED',
]);

/**
 * Status da Lalamove -> status interno. `DELIVERING` e `ON_GOING` porque e
 * assim que `lalamove-api/index.ts` (statusMap) e os relatorios ja tratam
 * "em transito"; mapear para o valor cru abriria um terceiro nome do mesmo
 * estado. `null` = desconhecido: nao altera o pedido.
 */
export const LALAMOVE_TO_INTERNAL: Readonly<Record<string, string>> = {
  ASSIGNING_DRIVER: 'PENDING',
  ON_GOING: 'ON_GOING',
  PICKED_UP: 'PICKED_UP',
  DELIVERING: 'ON_GOING',
  COMPLETED: 'COMPLETED',
  CANCELED: 'CANCELLED',
  CANCELLED: 'CANCELLED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
};

/**
 * Traduz o status cru da Lalamove. Devolve `null` quando nao conhece o valor —
 * o chamador deve ignorar o evento em vez de assumir um estado (o antigo
 * fallback `|| 'ON_GOING'` ressuscitava pedido concluido).
 */
export function mapLalamoveStatus(raw: unknown): string | null {
  const chave = String(raw ?? '').trim().toUpperCase();
  if (!chave) return null;
  return LALAMOVE_TO_INTERNAL[chave] ?? null;
}

/**
 * Codigos numericos da UAPI (painel Lalamove) -> status interno.
 * Antes vivia em lalamove-uapi/import-status.ts e devolvia 'CANCELED'
 * (grafia da API v3), que o enum order_status NAO aceita (so 'CANCELLED'):
 * importar pedido cancelado pela UAPI falhava com 22P02.
 */
export const UAPI_TO_INTERNAL: Readonly<Record<number, string>> = {
  0: 'ASSIGNING_DRIVER',
  1: 'ON_GOING',
  2: 'COMPLETED',
  3: 'CANCELLED',
};

/**
 * Decide se um codigo UAPI pode sobrescrever o status atual do pedido.
 * Nunca regride nem sobrescreve estado terminal.
 */
export function statusPodeAvancar(
  statusAtual: string | null | undefined,
  codigoUapi: number | undefined,
): { avanca: boolean; status: string | undefined } {
  const status = codigoUapi != null ? UAPI_TO_INTERNAL[codigoUapi] : undefined;
  if (!status) return { avanca: false, status: undefined };
  if (statusAtual == null) return { avanca: true, status };

  const atualRank = RANK[statusAtual];
  const novoRank = RANK[status];
  if (atualRank === undefined || novoRank === undefined) return { avanca: false, status };
  return { avanca: novoRank > atualRank, status };
}

export type TransitionDecision =
  | { apply: true }
  | { apply: false; reason: 'same_status' | 'terminal' | 'regression' | 'previous_status_mismatch' | 'unknown_status' };

/**
 * Decide se `newStatus` pode sobrescrever `oldStatus`.
 *
 * - `oldStatus` terminal -> nunca aplica.
 * - posto novo < posto atual -> evento atrasado, nao aplica.
 * - mesmo status -> nao aplica (nada a gravar).
 * - `previousStatus` (o que a Lalamove diz que era antes) divergente do estado
 *   atual -> evento fora de ordem, nao aplica.
 * - status desconhecido -> nao aplica.
 */
export function decideTransition(
  oldStatus: string | null | undefined,
  newStatus: string,
  previousStatus?: string | null,
): TransitionDecision {
  if (!(newStatus in RANK)) return { apply: false, reason: 'unknown_status' };

  const atual = oldStatus ?? null;
  if (atual !== null) {
    if (TERMINAL.has(atual)) return { apply: false, reason: 'terminal' };
    if (atual === newStatus) return { apply: false, reason: 'same_status' };
    const postoAtual = RANK[atual];
    if (postoAtual !== undefined && RANK[newStatus] < postoAtual) {
      return { apply: false, reason: 'regression' };
    }
  }

  const anterior = mapLalamoveStatus(previousStatus);
  if (anterior !== null && atual !== null && anterior !== atual) {
    return { apply: false, reason: 'previous_status_mismatch' };
  }

  return { apply: true };
}
