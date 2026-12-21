import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

function chainable(value: unknown): Record<string, ReturnType<typeof vi.fn>> {
  const self: Record<string, ReturnType<typeof vi.fn>> = {};
  const methods = ['select', 'eq', 'in', 'gte', 'not', 'limit', 'order', 'range'];
  for (const m of methods) {
    self[m] = vi.fn().mockReturnValue(self);
  }
  self.then = vi.fn().mockImplementation((resolve: (v: unknown) => void) =>
    Promise.resolve(value).then(resolve)
  ) as ReturnType<typeof vi.fn>;
  Object.defineProperty(self, Symbol.toStringTag, { value: 'Promise' });
  return self;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

import { supabase } from '@/integrations/supabase/client';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useRecentOrders', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('deve buscar e mapear pedidos corretamente', async () => {
    const mockOrders = [
      {
        id: 'ord-1', lalamove_id: 'LLM-001', internal_order_id: 'INT-001',
        status: 'COMPLETED', pickup_address: 'Rua A, 100',
        delivery_address: 'Rua B, 200', customer_name: 'Maria Souza',
        customer_phone: '11988888888', scheduled_at: '2026-03-15T10:00:00Z',
        estimated_delivery: '2026-03-15T11:00:00Z',
        actual_delivery: '2026-03-15T10:45:00Z',
        driver_id: 'drv-1', vehicle_type: 'MOTORCYCLE',
        total_cost: 25.50, currency: 'BRL', tags: ['urgente', 'fragil'],
        created_at: '2026-03-15T09:00:00Z', updated_at: '2026-03-15T10:45:00Z',
        drivers: { name: 'Carlos Silva', phone: '11999999999' },
      },
    ];

    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({ data: mockOrders, count: 1, error: null })
    );

    const { useRecentOrders } = await import('../useRecentOrders');
    const { result } = renderHook(() => useRecentOrders(1), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.orders).toHaveLength(1);
    const order = result.current.data!.orders[0];
    expect(order.lalamoveId).toBe('LLM-001');
    expect(order.internalOrderId).toBe('INT-001');
    expect(order.customerName).toBe('Maria Souza');
    expect(order.driverName).toBe('Carlos Silva');
    expect(order.driverPhone).toBe('11999999999');
    expect(order.totalCost).toBe(25.50);
    expect(order.scheduledAt).toBeInstanceOf(Date);
    expect(order.actualDelivery).toBeInstanceOf(Date);
    expect(order.tags).toEqual(['urgente', 'fragil']);
  });

  it('deve calcular paginação corretamente', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({ data: [], count: 45, error: null })
    );

    const { useRecentOrders } = await import('../useRecentOrders');
    const { result } = renderHook(() => useRecentOrders(2), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.totalCount).toBe(45);
    expect(result.current.data?.page).toBe(2);
    expect(result.current.data?.pageSize).toBe(20);
    expect(result.current.data?.totalPages).toBe(3);
  });

  it('deve lidar com driver null', async () => {
    const mockOrders = [
      {
        id: 'ord-2', lalamove_id: 'LLM-002', internal_order_id: null,
        status: 'PENDING', pickup_address: 'Rua C', delivery_address: 'Rua D',
        customer_name: 'Pedro', customer_phone: null,
        scheduled_at: '2026-03-15T10:00:00Z',
        estimated_delivery: null, actual_delivery: null,
        driver_id: null, vehicle_type: 'CAR',
        total_cost: 0, currency: 'BRL', tags: null,
        created_at: '2026-03-15T09:00:00Z', updated_at: '2026-03-15T09:00:00Z',
        drivers: null,
      },
    ];

    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({ data: mockOrders, count: 1, error: null })
    );

    const { useRecentOrders } = await import('../useRecentOrders');
    const { result } = renderHook(() => useRecentOrders(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));

    const order = result.current.data!.orders[0];
    expect(order.internalOrderId).toBeUndefined();
    expect(order.driverId).toBeUndefined();
    expect(order.driverName).toBeUndefined();
    expect(order.driverPhone).toBeUndefined();
    expect(order.estimatedDelivery).toBeUndefined();
    expect(order.actualDelivery).toBeUndefined();
    expect(order.customerPhone).toBe('');
    expect(order.tags).toEqual([]);
  });

  it('deve propagar erro do supabase', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({ data: null, count: null, error: { message: 'DB error' } })
    );

    const { useRecentOrders } = await import('../useRecentOrders');
    const { result } = renderHook(() => useRecentOrders(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('deve retornar totalPages 0 quando count é 0', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({ data: [], count: 0, error: null })
    );

    const { useRecentOrders } = await import('../useRecentOrders');
    const { result } = renderHook(() => useRecentOrders(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.totalPages).toBe(0);
    expect(result.current.data?.totalCount).toBe(0);
  });

  it('deve retornar totalCount 0 quando count é null', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({ data: [], count: null, error: null })
    );

    const { useRecentOrders } = await import('../useRecentOrders');
    const { result } = renderHook(() => useRecentOrders(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.totalCount).toBe(0);
  });

  it('deve lidar com data null', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({ data: null, count: 0, error: null })
    );

    const { useRecentOrders } = await import('../useRecentOrders');
    const { result } = renderHook(() => useRecentOrders(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.orders).toHaveLength(0);
  });

  it('deve mapear todos os status de pedido', async () => {
    const statuses = ['PENDING', 'MATCHED', 'ON_GOING', 'PICKED_UP', 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED'];
    const mockOrders = statuses.map((status, i) => ({
      id: `ord-s-${i}`, lalamove_id: `LLM-S-${i}`, internal_order_id: null,
      status, pickup_address: 'A', delivery_address: 'B',
      customer_name: 'C', customer_phone: null,
      scheduled_at: '2026-03-15T10:00:00Z',
      estimated_delivery: null, actual_delivery: null,
      driver_id: null, vehicle_type: 'MOTORCYCLE',
      total_cost: 0, currency: 'BRL', tags: [],
      created_at: '2026-03-15T09:00:00Z', updated_at: '2026-03-15T09:00:00Z',
      drivers: null,
    }));

    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({ data: mockOrders, count: 8, error: null })
    );

    const { useRecentOrders } = await import('../useRecentOrders');
    const { result } = renderHook(() => useRecentOrders(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.orders).toHaveLength(8);
    expect(result.current.data?.orders.map(o => o.status)).toEqual(statuses);
  });
});

describe('fetchOrderStats (etapa 230)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('busca os quatro numeros com head/count, sem trafegar linhas', async () => {
    const counts = [500, 12, 460, 28];
    let chamada = 0;
    const chains: Record<string, unknown>[] = [];
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() => {
      const c = chainable({ data: null, count: counts[chamada++] ?? 0, error: null });
      chains.push(c);
      return c;
    });

    const { fetchOrderStats } = await import('../useRecentOrders');
    const stats = await fetchOrderStats('ALL', '');

    // Com 500 pedidos a tela mostrava 'Total 500' e 'Concluidos 7' (a pagina).
    // Agora os quatro vem do banco, no escopo do filtro inteiro.
    expect(stats).toEqual({ total: 500, inProgress: 12, completed: 460, cancelled: 28 });
    expect(stats.total).toBe(stats.inProgress + stats.completed + stats.cancelled);
    for (const c of chains) {
      expect(c.select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
      expect(c.range).not.toHaveBeenCalled();
    }
  });

  it('respeita o filtro de status da tela', async () => {
    const chains: Record<string, unknown>[] = [];
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() => {
      const c = chainable({ data: null, count: 3, error: null });
      chains.push(c);
      return c;
    });

    const { fetchOrderStats } = await import('../useRecentOrders');
    await fetchOrderStats('COMPLETED');

    // total e 'concluidos' contam COMPLETED; os outros dois grupos nao tem
    // status em comum com o filtro, entao nao filtram por status (0 linhas).
    expect(chains[0].in).toHaveBeenCalledWith('status', ['COMPLETED']);
    expect(chains[1].in).not.toHaveBeenCalled();
    expect(chains[2].in).toHaveBeenCalledWith('status', ['COMPLETED']);
    expect(chains[3].in).not.toHaveBeenCalled();
  });
});

describe('useRecentOrders — página inválida na URL (etapa 268)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it.each([Number.NaN, 0, -3, 2.7])(
    'não manda intervalo inválido para o banco quando a página é %s',
    async (invalida) => {
      const chains: Record<string, ReturnType<typeof vi.fn>>[] = [];
      (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() => {
        const c = chainable({ data: [], count: 0, error: null });
        chains.push(c);
        return c;
      });

      const { useRecentOrders } = await import('../useRecentOrders');
      const { result } = renderHook(() => useRecentOrders(invalida), { wrapper: createWrapper() });
      await vi.waitFor(() => expect(result.current.isSuccess || result.current.isError).toBe(true));

      const [from, to] = chains[0].range.mock.calls[0] as [number, number];
      expect(Number.isFinite(from)).toBe(true);
      expect(Number.isFinite(to)).toBe(true);
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeGreaterThanOrEqual(from);
      // página normalizada volta em `page` (truncada e ao menos 1), nunca o valor cru
      expect(result.current.data?.page).toBe(Number.isFinite(invalida) ? Math.max(1, Math.trunc(invalida)) : 1);
    }
  );
});


describe('polling de pedidos virou fallback (item 255)', () => {
  it('useRecentOrders e useOrderStats consultam a cada 5 min, nao a cada 30 s', async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      createElement(QueryClientProvider, { client: qc }, children);

    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() =>
      chainable({ data: [], count: 0, error: null })
    );

    const { useRecentOrders, useOrderStats, PEDIDOS_FALLBACK_MS } = await import('../useRecentOrders');
    expect(PEDIDOS_FALLBACK_MS).toBe(5 * 60_000);

    renderHook(
      () => {
        useRecentOrders(1);
        useOrderStats('ALL');
      },
      { wrapper },
    );

    await vi.waitFor(() => {
      const temLista = qc.getQueryCache().findAll({ queryKey: ['recent-orders'] }).length > 0;
      const temStats = qc.getQueryCache().findAll({ queryKey: ['order-stats'] }).length > 0;
      expect(temLista && temStats).toBe(true);
    });

    const intervalos = qc
      .getQueryCache()
      .getAll()
      .map((q) => (q.options as { refetchInterval?: number | false }).refetchInterval);
    expect(intervalos).toContain(PEDIDOS_FALLBACK_MS);
    expect(intervalos).not.toContain(30_000);
  });
});
