// Item 176: as MVs de faturamento ficaram fechadas para authenticated; os hooks
// do painel de cache passam a ler pelas RPCs com checagem de papel.
import { describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const rpc = vi.fn();
const from = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...(args as [])),
    from: (...args: unknown[]) => from(...(args as [])),
  },
}));

const { useDeliveryMetricsCache, useHourlyMetricsCache } = await import('../useCachedStats');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('item 176 — metricas de cache lidas por RPC de manager/admin', () => {
  it('delivery metrics usa delivery_metrics_manager com a janela em dias', async () => {
    rpc.mockResolvedValue({
      data: [{
        delivery_date: '2026-12-18', total_orders: 4, completed_orders: 3,
        cancelled_orders: 1, in_progress_orders: 0, total_value: 120.5,
        avg_value: 30.125, cached_at: '2026-12-19T05:00:00Z',
      }],
      error: null,
    });

    const { result } = renderHook(() => useDeliveryMetricsCache(7), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(rpc).toHaveBeenCalledWith('delivery_metrics_manager', { p_days: 7 });
    expect(from).not.toHaveBeenCalled();
    expect(result.current.data?.[0]).toMatchObject({
      date: '2026-12-18', total_orders: 4, completed_orders: 3, cancelled_orders: 1, total_value: 120.5,
    });
  });

  it('hourly metrics usa hourly_metrics_manager com a janela em horas', async () => {
    rpc.mockReset();
    rpc.mockResolvedValue({
      data: [{
        hour: '2026-12-19T04:00:00Z', total_orders: 2, completed_orders: 1,
        avg_value: 10, total_value: 20, cached_at: '2026-12-19T05:00:00Z',
      }],
      error: null,
    });

    const { result } = renderHook(() => useHourlyMetricsCache(12), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(rpc).toHaveBeenCalledWith('hourly_metrics_manager', { p_hours: 12 });
    expect(from).not.toHaveBeenCalled();
    expect(result.current.data?.[0]).toMatchObject({ hour: '2026-12-19T04:00:00Z', total_orders: 2 });
  });
});
