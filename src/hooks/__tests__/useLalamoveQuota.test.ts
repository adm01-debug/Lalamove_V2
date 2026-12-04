import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn() },
}));

import { useLalamoveQuota } from '../useLalamoveQuota';
import { supabase } from '@/integrations/supabase/client';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

/** Cada chamada a from() consome o próximo valor da fila; o builder é thenable. */
function mockFrom(fila: unknown[]) {
  let i = 0;
  vi.mocked(supabase.from).mockImplementation(() => {
    const valor = fila[i++];
    const builder: Record<string, unknown> = {};
    for (const m of ['select', 'gte', 'not', 'lte', 'order', 'limit']) {
      builder[m] = vi.fn().mockReturnValue(builder);
    }
    Object.assign(builder, {
      then: (ok: (v: unknown) => void) => Promise.resolve(valor).then(ok),
      catch: (fail: (e: unknown) => void) => Promise.resolve(valor).catch(fail),
    });
    return builder as never;
  });
}

describe('useLalamoveQuota', () => {
  beforeEach(() => vi.clearAllMocks());

  it('usa o count do banco quando a amostra de 2000 linhas é menor que a janela', async () => {
    const amostra = Array.from({ length: 2000 }, (_, i) => ({
      id: String(i),
      method: 'POST',
      endpoint: '/v3/orders',
      status: 200,
      attempts: 1,
      created_at: new Date().toISOString(),
      usage_ratio: 10,
      limit_remaining: 500,
      limit_total: 600,
      limit_reset_at: null,
    }));
    mockFrom([
      { count: 2500, error: null },
      { count: 12, error: null },
      { count: 3, error: null },
      { data: amostra, error: null },
    ]);

    const { result } = renderHook(() => useLalamoveQuota(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.summary.totalCalls).toBe(2500);
    expect(result.current.summary.criticalCalls).toBe(12);
    expect(result.current.summary.errorCalls).toBe(3);
    expect(result.current.rows).toHaveLength(2000);
    expect(result.current.isSampleTruncated).toBe(true);
  });

  it('não sinaliza truncamento quando a amostra cobre a janela', async () => {
    mockFrom([
      { count: 40, error: null },
      { count: 0, error: null },
      { count: 1, error: null },
      {
        data: Array.from({ length: 40 }, (_, i) => ({
          id: String(i),
          method: 'GET',
          endpoint: '/v3/orders',
          status: 500,
          attempts: 1,
          created_at: '2026-12-04T00:00:00Z',
          usage_ratio: null,
          limit_remaining: null,
          limit_total: null,
          limit_reset_at: null,
        })),
        error: null,
      },
    ]);

    const { result } = renderHook(() => useLalamoveQuota(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.summary.totalCalls).toBe(40);
    expect(result.current.isSampleTruncated).toBe(false);
  });
});
