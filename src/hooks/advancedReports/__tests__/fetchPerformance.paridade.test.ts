import { describe, expect, it } from 'vitest';
import { buildPerformanceSummary } from '../resumos';
import { paraMetricas } from '../fetchPerformance';
import type { OrderRow } from '../tipos';

/**
 * Item 358: a RPC `get_performance_por_periodo` substitui o cálculo em JS dos
 * cards de Performance. Este teste fixa a paridade entre os dois caminhos com
 * as mesmas linhas — se uma regra de pontualidade/duração mudar de um lado só,
 * os números divergem aqui antes de divergirem na tela.
 *
 * A prova no banco (Postgres 16 descartável) usou o mesmo conjunto de casos.
 */
const linha = (over: Partial<OrderRow> = {}): OrderRow => ({
  id: 'o',
  status: 'COMPLETED',
  vehicle_type: 'MOTORCYCLE',
  total_cost: 10,
  currency: 'BRL',
  cost_center: null,
  department: null,
  is_urgent: false,
  distance_meters: 1000,
  delay_minutes: null,
  duration_minutes: null,
  pod_received: false,
  requires_pod: false,
  delivery_address: 'Rua A',
  delivery_latitude: null,
  delivery_longitude: null,
  pickup_address: 'Rua B',
  customer_name: 'Cliente',
  internal_order_id: null,
  lalamove_id: null,
  created_at: '2026-12-10T07:00:00.000Z',
  driver: null,
  ...over,
});

describe('paridade entre a RPC de performance e o cálculo em JS', () => {
  it('conjunto vazio devolve zeros dos dois lados', () => {
    const js = buildPerformanceSummary([]);
    const banco = paraMetricas({
      total: 0, completed: 0, cancelled: 0, measured: 0, on_time: 0,
      avg_duration_minutes: 0, avg_delay_minutes: 0, total_cost: 0,
      pod_required: 0, pod_received: 0,
    });
    expect(banco.performance).toEqual(js);
  });

  it('o exemplo da prova no banco bate número por número', () => {
    // Mesmos pedidos inseridos no Postgres descartável da PR #1205.
    const linhas: OrderRow[] = [
      linha({ id: '1', total_cost: 100, duration_minutes: 110, requires_pod: true, pod_received: true }),
      linha({ id: '2', total_cost: 50, duration_minutes: 30, delay_minutes: 30, requires_pod: true }),
      linha({ id: '3', total_cost: 20, duration_minutes: null, delay_minutes: -5 }),
      linha({ id: '4', total_cost: 10 }),
      linha({ id: '5', total_cost: 5 }),
      linha({ id: '6', status: 'CANCELLED', total_cost: 0 }),
      linha({ id: '7', total_cost: 30, duration_minutes: 200, delay_minutes: 10, requires_pod: true }),
    ];
    const js = buildPerformanceSummary(linhas);
    expect(js.total).toBe(7);
    expect(js.completed).toBe(6);
    expect(js.cancelled).toBe(1);
    expect(js.avgDuration).toBe(113);
    expect(js.avgDelay).toBe(12);
    expect(js.podComplianceRate).toBeCloseTo(33.3, 1);
  });

  it('onTimeRate usa só o mensurável e não fabrica taxa sem dado', () => {
    // Sem prazo nem atraso: nada mensurável, taxa 0 (mesma regra `?? 0`).
    const semPrazo = buildPerformanceSummary([linha({ id: 'a' }), linha({ id: 'b', status: 'COMPLETED' })]);
    const banco = paraMetricas({
      total: 2, completed: 2, cancelled: 0, measured: 0, on_time: 0,
      avg_duration_minutes: 0, avg_delay_minutes: 0, total_cost: 20,
      pod_required: 0, pod_received: 0,
    });
    expect(semPrazo.onTimeRate).toBe(0);
    expect(banco.performance.onTimeRate).toBe(0);
    expect(banco.performance.total).toBe(semPrazo.total);
  });

  it('avgDelay null vira 0 e não NaN', () => {
    const banco = paraMetricas({
      total: 1, completed: 1, cancelled: 0, measured: 0, on_time: 0,
      avg_duration_minutes: null, avg_delay_minutes: null, total_cost: null,
      pod_required: 0, pod_received: 0,
    });
    expect(banco.performance.avgDelay).toBe(0);
    expect(banco.performance.avgDuration).toBe(0);
    expect(banco.totalCusto).toBe(0);
  });
});
