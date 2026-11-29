/**
 * Sinais do Guardian para a tabela de pedidos e a analise preditiva
 * (etapa 125 / M-046).
 *
 * `stalled_threshold_minutes` e `route_deviation_threshold_minutes` sao a
 * TOLERANCIA cadastrada no pedido, nao uma medicao. O painel comparava a
 * tolerancia com 15 e marcava "Motorista Parado" em todo pedido cujo limiar
 * fosse maior que 15 - mesmo com o motorista rodando normalmente.
 *
 * O que mede de fato: `delay_minutes` (acumulado no pedido) e
 * `tracking_events.is_on_route` (ultimo ponto conhecido). E o que a edge
 * `check-driver-alerts` usa; aqui seguimos a mesma regra.
 */

export const DEFAULT_STALLED_THRESHOLD_MINUTES = 15;

export interface GuardianOrderInput {
  status: string | null;
  delay_minutes?: number | null;
  stalled_threshold_minutes?: number | null;
  /** Ultimo ponto de rastreio; `false` significa fora da rota. */
  is_on_route?: boolean | null;
}

export interface GuardianAlert {
  label: 'Motorista Parado' | 'Desvio de Rota';
}

const EM_CURSO = new Set(['ON_GOING', 'PICKED_UP']);

/** Minutos parado observados. Sem rastreio ou sem atraso medido, zero. */
export function stalledMinutes(order: GuardianOrderInput): number {
  const atraso = order.delay_minutes ?? 0;
  return atraso > 0 ? atraso : 0;
}

/** O motorista esta parado acima da tolerancia cadastrada? */
export function isStalled(order: GuardianOrderInput): boolean {
  if (!order.status || !EM_CURSO.has(order.status)) return false;
  const tolerancia = order.stalled_threshold_minutes ?? DEFAULT_STALLED_THRESHOLD_MINUTES;
  return stalledMinutes(order) >= tolerancia;
}

/**
 * O motorista saiu da rota? O pedido (`lalamove_orders`) nao carrega esse
 * dado; ele vem do ultimo ponto de `tracking_events`.
 */
export function isOffRoute(order: { status: string | null }, lastPointOnRoute?: boolean | null): boolean {
  if (!order.status || !EM_CURSO.has(order.status)) return false;
  return lastPointOnRoute === false;
}

/** Marca unica do alerta Guardian na tabela de pedidos. */
export function guardianAlert(order: GuardianOrderInput): GuardianAlert | null {
  if (isStalled(order)) return { label: 'Motorista Parado' };
  if (isOffRoute(order)) return { label: 'Desvio de Rota' };
  return null;
}
