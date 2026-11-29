export interface OnTimeOrderLike {
  status?: string | null;
  estimated_delivery?: string | null;
  actual_delivery?: string | null;
}

/**
 * Percentual de entregas concluidas dentro do prazo.
 * `null` quando nao ha entrega concluida com previsao e horario reais:
 * sem base medida, a tela mostra "sem dados" em vez de um numero inventado.
 * Pedido sem previsao ou sem horario real conta como no prazo (mesma regra ja
 * usada em useSLAMetrics), por isso nao pode ser comparado com zero numerico.
 */
export function computeOnTimeRate(orders: OnTimeOrderLike[]): number | null {
  const completed = orders.filter((o) => o.status === "COMPLETED");
  const measurable = completed.filter((o) => o.estimated_delivery && o.actual_delivery);
  if (completed.length === 0 || measurable.length === 0) return null;
  const onTime = measurable.filter(
    (o) => new Date(o.actual_delivery as string) <= new Date(o.estimated_delivery as string)
  ).length;
  return Math.round((onTime / measurable.length) * 100);
}
