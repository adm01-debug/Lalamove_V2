/**
 * UX-132: depois de decidir um item da fila, quem assume o lugar dele. A fila
 * recarrega deslocada, entao o próximo é o que cai no mesmo índice; se o decidido
 * era o último da página, o anterior passa a ser o atual.
 */
export function proximoDaFila<T extends { id: string }>(
  itens: readonly T[],
  decididoId: string,
): T | null {
  const restantes = itens.filter((item) => item.id !== decididoId);
  if (restantes.length === 0) return null;
  const indice = itens.findIndex((item) => item.id === decididoId);
  const posicao = indice < 0 ? 0 : Math.min(indice, restantes.length - 1);
  return restantes[posicao] ?? null;
}
