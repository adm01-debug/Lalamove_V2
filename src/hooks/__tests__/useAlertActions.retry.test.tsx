import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const update = vi.fn();
const supabaseFrom = vi.fn(() => ({ update }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...args: unknown[]) => supabaseFrom(...(args as [])),
    rpc: vi.fn(),
  },
}));

const toastErroComRetry = vi.fn();
vi.mock('@/lib/toastErroComRetry', () => ({ toastErroComRetry: (...a: unknown[]) => toastErroComRetry(...a) }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('./useRealtimeSubscriptions', () => ({ useAlertsRealtime: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

const { useAlertActions } = await import('../useActiveAlerts');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useAlertActions: erro oferece Tentar de novo (item 132)', () => {
  beforeEach(() => {
    update.mockReset();
    toastErroComRetry.mockReset();
  });

  it('dispensar alerta que falha leva o id na acao de repetir', async () => {
    const erro = new Error('rede caiu');
    update.mockReturnValue({
      eq: () => Promise.resolve({ error: erro }),
    });

    const { result } = renderHook(() => useAlertActions(), { wrapper });
    act(() => {
      result.current.dismissMutation.mutate('alerta-1');
    });

    await waitFor(() => expect(toastErroComRetry).toHaveBeenCalled());
    const [titulo, , repetir] = toastErroComRetry.mock.calls[0];
    expect(titulo).toBe('Falha ao dispensar alerta.');
    expect(typeof repetir).toBe('function');

    act(() => repetir());
    await waitFor(() => expect(toastErroComRetry).toHaveBeenCalledTimes(2));
  });
});
