/**
 * Regras puras da importação em massa da UAPI (ação `bulk-import`).
 *
 * Extraídas do `index.ts` para poder testar sem rede: o achado C-009 foi um
 * upsert que rebaixava status e apagava endereço/cliente de pedidos já
 * corretos, porque o mapa da UAPI só cobre 4 estados.
 */

/** Códigos numéricos da UAPI → status interno. Código desconhecido = sem mapeamento. */
export const UAPI_STATUS_PARA_LOCAL: Record<number, string> = {
  0: 'ASSIGNING_DRIVER', // Matching
  1: 'ON_GOING',         // Em andamento
  2: 'COMPLETED',        // Concluído
  3: 'CANCELLED',        // Cancelado (grafia do enum order_status; a API v3 usa CANCELED)
};

/** Ordem de progressão do pedido; espelha ORDER_STATUS_RANK de src/types/lalamove.ts. */
export const ORDEM_STATUS: Record<string, number> = {
  PENDING: 0,
  QUOTED: 0,
  ASSIGNING_DRIVER: 0,
  MATCHED: 0,
  ON_GOING: 1,
  PICKED_UP: 2,
  DELIVERING: 3,
  COMPLETED: 4,
  CANCELED: 4,
  CANCELLED: 4,
  REJECTED: 4,
  EXPIRED: 4,
};

/**
 * Diz se o status atual pode ser substituído pelo que veio da UAPI.
 * Nunca regride e nunca sobrescreve estado terminal; código não mapeado não
 * mexe na coluna.
 */
export function statusPodeAvancar(
  statusAtual: string | null | undefined,
  codigoUapi: number | undefined,
): { avanca: boolean; status: string | undefined } {
  const status = codigoUapi != null ? UAPI_STATUS_PARA_LOCAL[codigoUapi] : undefined;
  if (!status) return { avanca: false, status: undefined };
  if (statusAtual == null) return { avanca: true, status };

  const atualRank = ORDEM_STATUS[statusAtual];
  const novoRank = ORDEM_STATUS[status];
  // Vocabulário desconhecido nos dois lados: não arrisca.
  if (atualRank === undefined || novoRank === undefined) return { avanca: false, status };
  return { avanca: novoRank > atualRank, status };
}
