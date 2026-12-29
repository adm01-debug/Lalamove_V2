import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockCalls, mockRows } = vi.hoisted(() => ({
  mockCalls: [] as Array<{ metodo: string; valor: unknown }>,
  mockRows: { value: [] as Record<string, unknown>[] },
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder: Record<string, unknown> = {};
  const registrar = (metodo: string) => (valor: unknown) => {
    mockCalls.push({ metodo, valor });
    return builder;
  };
  builder.select = registrar('select');
  builder.eq = registrar('eq');
  builder.in = registrar('in');
  builder.or = registrar('or');
  builder.order = registrar('order');
  builder.range = registrar('range');
  builder.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve({ data: mockRows.value, error: null }).then(resolve);
  return { supabase: { from: () => builder } };
});

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }));

import { fetchAllOrders } from '../useRecentOrders';

function linha(id: string) {
  return {
    id, lalamove_id: `L-${id}`, internal_order_id: null, status: 'ON_GOING',
    pickup_address: 'Rua A', delivery_address: 'Rua B', customer_name: 'Cliente',
    customer_phone: null, scheduled_at: null, estimated_delivery: null,
    actual_delivery: null, driver_id: null, drivers: { name: 'D', phone: '11' },
    vehicle_type: 'MOTO', total_cost: '10.5', currency: 'BRL', tags: null,
    share_link: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  };
}

describe('fetchAllOrders (etapa 193)', () => {
  beforeEach(() => { mockCalls.length = 0; mockRows.value = []; });

  it('aplica os filtros de status e busca, e mapeia o pedido', async () => {
    mockRows.value = [linha('1')];
    const r = await fetchAllOrders('COMPLETED', 'ABC123');
    expect(mockCalls.some(c => c.metodo === 'eq')).toBe(true);
    expect(mockCalls.some(c => c.metodo === 'or' && String(c.valor).includes('ABC123'))).toBe(true);
    expect(r).toHaveLength(1);
    expect(r[0].lalamoveId).toBe('L-1');
    expect(r[0].driverName).toBe('D');
    expect(r[0].totalCost).toBe(10.5);
  });

  it('quando ALL e sem busca nao filtra', async () => {
    mockRows.value = [linha('1')];
    await fetchAllOrders('ALL', '');
    expect(mockCalls.some(c => c.metodo === 'eq')).toBe(false);
    expect(mockCalls.some(c => c.metodo === 'or')).toBe(false);
  });

  // Item 731: Guardian e selo de POD liam campos que o banco nao tem (`pod_required`/`pod_url`)
  // e nunca mapeados (`supplier_contact`/`auto_notify_supplier`/`stalled_threshold_minutes`),
  // entao o bloco Guardian e o selo "Falta POD" nunca apareciam.
  it('mapeia os campos do Guardian e do POD com os nomes do banco', async () => {
    mockRows.value = [{
      ...linha('1'),
      requires_pod: true,
      pod_received: false,
      supplier_contact: '11999998888',
      auto_notify_supplier: true,
      stalled_threshold_minutes: 25,
    }];
    const r = await fetchAllOrders('ALL', '');
    expect(r[0].requiresPod).toBe(true);
    expect(r[0].podReceived).toBe(false);
    expect(r[0].supplierContact).toBe('11999998888');
    expect(r[0].autoNotifySupplier).toBe(true);
    expect(r[0].stalledThresholdMinutes).toBe(25);
  });

  it('sem os campos no banco deixa indefinido em vez de inventar valor', async () => {
    mockRows.value = [linha('1')];
    const r = await fetchAllOrders('ALL', '');
    expect(r[0].requiresPod).toBeUndefined();
    expect(r[0].podReceived).toBeUndefined();
    expect(r[0].supplierContact).toBeUndefined();
    expect(r[0].stalledThresholdMinutes).toBeUndefined();
  });
});
