/**
 * Fonte unica da pontualidade. Cada tela calculava do seu jeito e os percentuais
 * nao batiam; pior, pedido sem prazo registrado entrava como "no prazo".
 *
 * Contrato:
 * - Prazo contratual = `estimated_delivery`; sem ele, `scheduled_at`.
 * - Mensuravel = entregue (`actual_delivery`) E com prazo. `delay_minutes` e o
 *   ultimo recurso, quando nem estimated nem scheduled existem.
 * - O denominador e so o mensuravel; o resto vem separado em `unmeasured`.
 */
export type OnTimeOrder = {
  status?: string | null;
  actual_delivery?: string | null;
  estimated_delivery?: string | null;
  scheduled_at?: string | null;
  delay_minutes?: number | null;
};

const STATUS_ENTREGUE = new Set(["COMPLETED", "DELIVERED", "FINISHED"]);

function entregue(order: OnTimeOrder): boolean {
  if (!order.actual_delivery) return false;
  if (order.status && !STATUS_ENTREGUE.has(String(order.status).toUpperCase())) return false;
  return true;
}

function prazoDe(order: OnTimeOrder): string | null {
  return order.estimated_delivery ?? order.scheduled_at ?? null;
}

export function isOnTimeMeasurable(order: OnTimeOrder): boolean {
  if (!entregue(order)) return false;
  return prazoDe(order) != null || order.delay_minutes != null;
}

export function isOnTime(order: OnTimeOrder): boolean {
  if (!isOnTimeMeasurable(order)) return false;
  const prazo = prazoDe(order);
  if (!prazo) return (order.delay_minutes ?? 0) <= 0;
  return new Date(order.actual_delivery!).getTime() <= new Date(prazo).getTime();
}

export type OnTimeResult = {
  /** Percentual arredondado, ou null quando nao ha pedido mensuravel. */
  rate: number | null;
  onTime: number;
  measured: number;
  /** Entregues sem prazo registrado: nao entram na conta, mas a tela pode citar. */
  unmeasured: number;
};

export function onTimeRate(orders: readonly OnTimeOrder[]): OnTimeResult {
  let onTime = 0;
  let measured = 0;
  let unmeasured = 0;
  for (const order of orders) {
    if (!isOnTimeMeasurable(order)) {
      if (entregue(order)) unmeasured++;
      continue;
    }
    measured++;
    if (isOnTime(order)) onTime++;
  }
  return {
    rate: measured > 0 ? Math.round((onTime / measured) * 100) : null,
    onTime,
    measured,
    unmeasured,
  };
}

/** So o percentual; alias mantido para quem ja consumia este nome. */
export function computeOnTimeRate(orders: readonly OnTimeOrder[]): number | null {
  return onTimeRate(orders).rate;
}
