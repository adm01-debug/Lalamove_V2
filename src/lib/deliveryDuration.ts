/**
 * Duracao de entrega em minutos, fonte unica dos quatro paineis que mostram
 * "tempo medio de entrega" (Analytics, Relatorios, SLA e Metricas).
 *
 * Antes cada tela tinha a sua regra: o Analytics somava apenas pedidos com os
 * dois horarios mas dividia por TODOS os concluidos (media puxada para baixo) e
 * usava `Math.abs`, transformando entrega adiantada em atraso; os outros dois
 * ainda cortavam outliers em limites diferentes (480 e 1440 min).
 */

/** Corte de outlier: acima disso o horario e considerado inconsistente, nao "lento". */
export const MAX_DELIVERY_MINUTES = 480;

export type DeliveryTimes = {
  scheduled_at?: string | null;
  actual_delivery?: string | null;
};

/**
 * Minutos entre o horario agendado e a entrega efetiva.
 * Retorna `null` quando nao ha como medir: falta um dos horarios, data invalida,
 * duracao zero/negativa (horario invertido no banco) ou acima do corte.
 */
export function deliveryDurationMinutes(order: DeliveryTimes): number | null {
  if (!order.scheduled_at || !order.actual_delivery) return null;
  const start = new Date(order.scheduled_at).getTime();
  const end = new Date(order.actual_delivery).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  const minutes = (end - start) / 60000;
  if (minutes <= 0 || minutes >= MAX_DELIVERY_MINUTES) return null;
  return minutes;
}

/**
 * Media de entrega (minutos, arredondada) sobre a populacao correta: divide
 * apenas pelos pedidos que tem duracao mensuravel. `null` = sem dado, para a
 * tela mostrar "sem dados" em vez de um zero fabricado.
 */
export function averageDeliveryMinutes(orders: DeliveryTimes[], fallback = 0): number | null {
  const durations: number[] = [];
  for (const order of orders) {
    const minutes = deliveryDurationMinutes(order);
    if (minutes !== null) durations.push(minutes);
  }
  if (durations.length === 0) return fallback === 0 ? null : fallback;
  return Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length);
}
