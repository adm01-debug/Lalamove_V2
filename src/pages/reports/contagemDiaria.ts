import { format } from 'date-fns';
import type { DailyStats } from './useReportData';

/** Entregas, concluidas e canceladas de cada dia; pedido fora do periodo e ignorado. */
export function acumularContagemDiaria(
  orders: Array<{ created_at: string; status: string }>,
  dailyMap: Map<string, DailyStats>,
): void {
  for (const order of orders) {
    const day = dailyMap.get(format(new Date(order.created_at), 'yyyy-MM-dd'));
    if (!day) continue;
    day.deliveries++;
    if (order.status === 'COMPLETED') day.completed++;
    if (order.status === 'CANCELLED') day.cancelled++;
  }
}
