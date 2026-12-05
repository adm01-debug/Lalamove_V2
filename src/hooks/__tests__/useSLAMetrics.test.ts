import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

function chainable(value: unknown): Record<string, ReturnType<typeof vi.fn>> {
  const self: Record<string, ReturnType<typeof vi.fn>> = {};
  const methods = ['select', 'eq', 'in', 'gte', 'not', 'limit', 'order'];
  for (const m of methods) self[m] = vi.fn().mockReturnValue(self);
  self.then = vi.fn().mockImplementation((resolve: (v: unknown) => void) =>
    Promise.resolve(value).then(resolve)
  ) as ReturnType<typeof vi.fn>;
  Object.defineProperty(self, Symbol.toStringTag, { value: 'Promise' });
  return self;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));

vi.mock('../useRealtimeSubscriptions', () => ({
  useSLAMetricsRealtime: vi.fn(),
}));

import { supabase } from '@/integrations/supabase/client';

/** Linha unica devolvida por `get_sla_metrics`. */
function slaRow(over: Partial<Record<string, unknown>> = {}) {
  return {
    total_orders: 0,
    total_active: 0,
    on_time: 0,
    late: 0,
    at_risk: 0,
    measured: 0,
    avg_delivery_minutes: null,
    fastest_delivery: null,
    slowest_delivery: null,
    status_breakdown: [],
    hourly_stats: [],
    ...over,
  };
}

function mockRpc(row: unknown, error: unknown = null) {
  (supabase.rpc as ReturnType<typeof vi.fn>).mockResolvedValue({ data: row, error });
}

function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);
}

describe('useSLAMetrics', () => {

  it('etapa 248: conta motoristas distintos, nao linhas de rastreamento', async () => {
    // Um motorista com dois pedidos em curso: active_tracking tem duas linhas.
    const tracking = [
      { driver_id: 'd1', is_stopped: false, is_on_route: true, speed: 30 },
      { driver_id: 'd1', is_stopped: false, is_on_route: true, speed: 25 },
      { driver_id: 'd2', is_stopped: true, is_on_route: false, speed: 0 },
    ];

    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
      if (table === 'active_tracking') return chainable({ data: tracking, error: null });
      return chainable({ data: [], error: null });
    });
    mockRpc([slaRow()]);

    const { useSLAMetrics } = await import('../useSLAMetrics');
    const { result } = renderHook(() => useSLAMetrics(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data!.activeDrivers).toBe(2);
    // O card "parados" continua por pedido? Nao: segue o motorista parado (d2).
    expect(result.current.data!.stoppedDrivers).toBe(1);
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('consome a agregacao do banco em vez de baixar as linhas', async () => {
    const tracking = [
      { driver_id: 'd1', is_stopped: false, is_on_route: true, speed: 30 },
      { driver_id: 'd2', is_stopped: true, is_on_route: false, speed: 0 },
    ];
    const alerts = [{ severity: 'CRITICAL' }, { severity: 'WARNING' }, { severity: 'WARNING' }];

    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
      if (table === 'active_tracking') return chainable({ data: tracking, error: null });
      if (table === 'alerts') return chainable({ data: alerts, error: null });
      if (table === 'driver_approval_queue') return chainable({ data: [{ id: 'a1' }], error: null });
      return chainable({ data: [], error: null });
    });
    mockRpc([
      slaRow({
        total_orders: 3,
        total_active: 1,
        on_time: 1,
        late: 1,
        at_risk: 1,
        measured: 2,
        avg_delivery_minutes: 60,
        fastest_delivery: 30,
        slowest_delivery: 90,
        status_breakdown: [{ status: 'COMPLETED', count: 2 }, { status: 'ON_GOING', count: 1 }],
        hourly_stats: [{ hour: '08:00', completed: 2, onTime: 1 }],
      }),
    ]);

    const { useSLAMetrics } = await import('../useSLAMetrics');
    const { result } = renderHook(() => useSLAMetrics(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));

    // O teto de 1000 linhas do PostgREST nao alcanca mais o painel.
    expect(supabase.from).not.toHaveBeenCalledWith('lalamove_orders');
    expect(supabase.rpc).toHaveBeenCalledWith(
      'get_sla_metrics',
      expect.objectContaining({ p_from: expect.any(String) }),
    );

    const m = result.current.data!;
    expect(m.onTimeDeliveries).toBe(1);
    expect(m.lateDeliveries).toBe(1);
    expect(m.atRiskDeliveries).toBe(1);
    expect(m.totalActiveDeliveries).toBe(1);
    expect(m.onTimeRate).toBe(50);
    expect(m.avgDeliveryTime).toBe(60);
    expect(m.fastestDelivery).toBe(30);
    expect(m.slowestDelivery).toBe(90);
    expect(m.activeDrivers).toBe(2);
    expect(m.stoppedDrivers).toBe(1);
    expect(m.offRouteDrivers).toBe(1);
    expect(m.criticalAlerts).toBe(1);
    expect(m.warningAlerts).toBe(2);
    expect(m.pendingApprovals).toBe(1);
    expect(m.hourlyStats).toHaveLength(24);
    expect(m.hourlyStats.find((h) => h.hour === '08:00')).toEqual({
      hour: '08:00',
      completed: 2,
      onTime: 1,
    });
    expect(m.hourlyStats.find((h) => h.hour === '09:00')).toEqual({
      hour: '09:00',
      completed: 0,
      onTime: 0,
    });
  });

  it('devolve onTimeRate null quando nenhuma entrega e mensuravel', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() =>
      chainable({ data: [], error: null })
    );
    mockRpc([slaRow()]);

    const { useSLAMetrics } = await import('../useSLAMetrics');
    const { result } = renderHook(() => useSLAMetrics(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data!.onTimeRate).toBeNull();
    expect(result.current.data!.avgDeliveryTime).toBe(0);
    expect(result.current.data!.statusBreakdown).toHaveLength(0);
    expect(result.current.data!.hourlyStats).toHaveLength(24);
  });

  it('mantem o statusBreakdown inteiro vindo do banco', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() =>
      chainable({ data: [], error: null })
    );
    const statusList = ['PENDING', 'MATCHED', 'ON_GOING', 'PICKED_UP', 'COMPLETED', 'CANCELLED'];
    const breakdown = statusList.map((status, i) => ({ status, count: 30 + i }));
    mockRpc([slaRow({ total_orders: 195, status_breakdown: breakdown })]);

    const { useSLAMetrics } = await import('../useSLAMetrics');
    const { result } = renderHook(() => useSLAMetrics(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));

    const m = result.current.data!;
    expect(m.statusBreakdown).toHaveLength(statusList.length);
    const totalFromBreakdown = m.statusBreakdown.reduce((s, b) => s + b.count, 0);
    expect(totalFromBreakdown).toBe(195);
  });

  it('propaga erro da agregacao em vez de publicar pontualidade fabricada', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() =>
      chainable({ data: [], error: null })
    );
    mockRpc(null, { message: 'permission denied' });

    const { useSLAMetrics } = await import('../useSLAMetrics');
    const { result } = renderHook(() => useSLAMetrics(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect((result.current.error as { message: string }).message).toBe('permission denied');
  });
});

describe('etapa 223 — canal realtime nao e recriado a cada render', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('entrega o mesmo callback ao canal em renders sucessivos', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() =>
      chainable({ data: [], error: null }),
    );
    mockRpc([slaRow()]);

    const realtime = await import('../useRealtimeSubscriptions');
    const { useSLAMetrics } = await import('../useSLAMetrics');
    const { result, rerender } = renderHook(() => useSLAMetrics(), { wrapper: createWrapper() });

    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));

    rerender();
    rerender();

    const chamadas = vi.mocked(realtime.useSLAMetricsRealtime).mock.calls;
    expect(chamadas.length).toBeGreaterThanOrEqual(3);
    const primeiro = chamadas[0][0];
    for (const [cb] of chamadas) expect(cb).toBe(primeiro);
  });
});
