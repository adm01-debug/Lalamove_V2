import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FILTERS, type OrderRow } from '../tipos';
import {
  buildComparison,
  buildCostSummary,
  buildDaily,
  buildDailyComparison,
  buildFilterOptions,
  buildGeography,
  buildGeoPoints,
  buildPerformanceSummary,
  buildPredicate,
} from '../resumos';

const NOW = new Date('2026-12-03T12:00:00.000Z');

function row(over: Partial<OrderRow> = {}): OrderRow {
  return {
    id: 'o1',
    status: 'COMPLETED',
    vehicle_type: 'CAR',
    total_cost: 100,
    currency: 'BRL',
    cost_center: 'CC1',
    department: 'DEP1',
    is_urgent: false,
    distance_meters: 5000,
    delay_minutes: 5,
    duration_minutes: 30,
    pod_received: true,
    requires_pod: true,
    delivery_address: 'Rua X, São Paulo - SP',
    delivery_latitude: -23.5,
    delivery_longitude: -46.6,
    pickup_address: 'Rua Y',
    customer_name: 'ACME',
    internal_order_id: 'PED-1',
    lalamove_id: 'LM-1',
    created_at: NOW.toISOString(),
    driver: { name: 'João' },
    ...over,
  };
}

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterAll(() => {
  vi.useRealTimers();
});

describe('buildFilterOptions', () => {
  it('lista valores únicos ignorando nulos', () => {
    const options = buildFilterOptions([
      row(),
      row({ id: 'o2', status: 'CANCELLED', vehicle_type: null, department: null, driver: null }),
    ]);
    expect(options.statuses.sort()).toEqual(['CANCELLED', 'COMPLETED']);
    expect(options.vehicles).toEqual(['CAR']);
    expect(options.departments).toEqual(['DEP1']);
    expect(options.drivers).toEqual(['João']);
  });
});

describe('buildPredicate', () => {
  it('sem filtros aceita tudo', () => {
    const predicate = buildPredicate({ ...DEFAULT_FILTERS });
    expect(predicate(row())).toBe(true);
  });

  it('filtra por status, veículo, urgência, busca e faixa de custo', () => {
    const filters = {
      ...DEFAULT_FILTERS,
      status: 'COMPLETED',
      vehicleType: 'CAR',
      urgency: 'normal' as const,
      search: 'acme',
      costMin: '50',
      costMax: '150',
    };
    const predicate = buildPredicate(filters);
    expect(predicate(row())).toBe(true);
    expect(predicate(row({ status: 'CANCELLED' }))).toBe(false);
    expect(predicate(row({ vehicle_type: 'VAN' }))).toBe(false);
    expect(predicate(row({ is_urgent: true }))).toBe(false);
    expect(predicate(row({ customer_name: 'Outra' }))).toBe(false);
    expect(predicate(row({ total_cost: 10 }))).toBe(false);
    expect(predicate(row({ total_cost: 500 }))).toBe(false);
  });

  it('urgência "urgent" só aceita urgentes', () => {
    const predicate = buildPredicate({ ...DEFAULT_FILTERS, urgency: 'urgent' });
    expect(predicate(row({ is_urgent: true }))).toBe(true);
    expect(predicate(row({ is_urgent: false }))).toBe(false);
  });

  it('aceita busca em endereço e motorista', () => {
    const predicate = buildPredicate({ ...DEFAULT_FILTERS, search: 'joão' });
    expect(predicate(row())).toBe(true);
  });
});

describe('buildCostSummary', () => {
  it('ignora custo zero e agrupa por departamento', () => {
    const summary = buildCostSummary([
      row(),
      row({ id: 'o2', total_cost: null, distance_meters: 5000 }),
      row({ id: 'o3', total_cost: 300, department: null, cost_center: 'CC2' }),
    ]);
    expect(summary.totalCost).toBe(400);
    expect(summary.avgCost).toBe(200);
    expect(summary.costPerKm).toBeCloseTo(40, 2);
    expect(summary.currency).toBe('BRL');
    expect(summary.byGroup.map((g) => g.label)).toEqual(['CC2', 'DEP1']);
  });

  it('sem custo devolve zeros', () => {
    const summary = buildCostSummary([]);
    expect(summary.totalCost).toBe(0);
    expect(summary.avgCost).toBe(0);
    expect(summary.costPerKm).toBe(0);
    expect(summary.byGroup).toEqual([]);
  });
});

describe('buildPerformanceSummary', () => {
  it('calcula taxas de conclusão, cancelamento e POD', () => {
    const perf = buildPerformanceSummary([
      row(),
      row({ id: 'o2', status: 'CANCELLED', pod_received: false }),
      row({ id: 'o3', status: 'ON_GOING', requires_pod: false, duration_minutes: null, delay_minutes: null }),
    ]);
    expect(perf.total).toBe(3);
    expect(perf.completed).toBe(1);
    expect(perf.cancelled).toBe(1);
    expect(perf.completionRate).toBeCloseTo(33.3, 1);
    expect(perf.cancellationRate).toBeCloseTo(33.3, 1);
    expect(perf.avgDuration).toBe(30);
    expect(perf.podComplianceRate).toBe(50);
  });

  it('lista vazia não divide por zero', () => {
    const perf = buildPerformanceSummary([]);
    expect(perf).toMatchObject({ total: 0, completionRate: 0, cancellationRate: 0, podComplianceRate: 0 });
  });
});

describe('buildGeoPoints', () => {
  it('ignora pedidos sem coordenadas e satura atraso negativo', () => {
    const points = buildGeoPoints([
      row(),
      row({ id: 'o2', delivery_latitude: null }),
      row({ id: 'o3', delivery_latitude: -23.6, delivery_longitude: -46.7, delay_minutes: -4 }),
    ]);
    expect(points).toHaveLength(2);
    expect(points[0]).toMatchObject({ lat: -23.5, lng: -46.6, cost: 100, delay: 5 });
    expect(points[1].delay).toBe(0);
  });
});

describe('buildGeography', () => {
  it('usa a região resolvida por coordenada quando existir', () => {
    const rows = buildGeography([row()], { '-23.5,-46.6': 'São Paulo' });
    expect(rows[0].region).toBe('São Paulo - SP');
    expect(rows[0].count).toBe(1);
    expect(rows[0].totalCost).toBe(100);
  });

  it('cai no endereço quando não há região resolvida', () => {
    const rows = buildGeography([row()], {});
    expect(rows[0].region).toContain('São Paulo');
  });
});

describe('buildDaily', () => {
  it('devolve uma série com o tamanho do período', () => {
    const daily = buildDaily([row(), row({ id: 'o2', status: 'CANCELLED' })], '7');
    expect(daily).toHaveLength(8);
    expect(daily[7].deliveries).toBe(2);
  });

  it('período inválido cai em 30 dias', () => {
    expect(buildDaily([], 'abc')).toHaveLength(31);
  });
});

describe('buildComparison', () => {
  it('sem período anterior marca hasPrevious=false', () => {
    const cmp = buildComparison([row()], []);
    expect(cmp.hasPrevious).toBe(false);
    expect(cmp.current.deliveries).toBe(1);
  });

  it('com período anterior calcula deltas', () => {
    const cmp = buildComparison([row(), row({ id: 'o2' })], [row()]);
    expect(cmp.hasPrevious).toBe(true);
    expect(cmp.current.deliveries).toBe(2);
    expect(cmp.previous.deliveries).toBe(1);
    expect(cmp.deltas.deliveries).toBe(100);
  });
});

describe('buildDailyComparison', () => {
  it('alinha atual e anterior por dia', () => {
    const anterior = new Date(NOW.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const days = buildDailyComparison(
      [row()],
      [row({ id: 'o2', created_at: anterior }), row({ id: 'o3', created_at: anterior })],
      '5',
    );
    expect(days).toHaveLength(5);
    expect(days[2]).toMatchObject({ current: 0, previous: 2, label: 'Dia 3' });
  });
});
