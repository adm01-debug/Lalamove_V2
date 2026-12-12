import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

// UX-131: desfazer o "dispensar" e o "marcar como lido" do sino. Sem estes
// testes, um clique errado continuaria irreversivel sem ninguem perceber.

function chainable(value: unknown): Record<string, ReturnType<typeof vi.fn>> {
  const self: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const m of ['select', 'eq', 'in', 'gte', 'not', 'limit', 'order', 'update', 'delete', 'insert', 'single', 'maybeSingle', 'range']) {
    self[m] = vi.fn().mockReturnValue(self);
  }
  self.then = vi.fn().mockImplementation((resolve: (v: unknown) => void) =>
    Promise.resolve(value).then(resolve),
  ) as ReturnType<typeof vi.fn>;
  Object.defineProperty(self, Symbol.toStringTag, { value: 'Promise' });
  return self;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    channel: vi.fn().mockReturnValue({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
    }),
    removeChannel: vi.fn(),
  },
}));

vi.mock('../useRealtimeSubscriptions', () => ({
  useAlertsRealtime: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'user-1' },
    session: null,
    loading: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
  }),
}));

import { supabase } from '@/integrations/supabase/client';
import { useAlertActions } from '../useActiveAlerts';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useAlertActions - desfazer (UX-131)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('restaura o alerta dispensado', async () => {
    const chain = chainable({ error: null });
    vi.mocked(supabase.from).mockReturnValue(chain as never);

    const { result } = renderHook(() => useAlertActions(), { wrapper: createWrapper() });
    result.current.restoreMutation.mutate('alert-1');

    await waitFor(() => expect(result.current.restoreMutation.isSuccess).toBe(true));
    expect(supabase.from).toHaveBeenCalledWith('alerts');
    expect(chain.update).toHaveBeenCalledWith({ is_dismissed: false });
    expect(chain.eq).toHaveBeenCalledWith('id', 'alert-1');
  });

  it('devolve o alerta para nao lido', async () => {
    const chain = chainable({ error: null });
    vi.mocked(supabase.from).mockReturnValue(chain as never);

    const { result } = renderHook(() => useAlertActions(), { wrapper: createWrapper() });
    result.current.markAsUnreadMutation.mutate('alert-2');

    await waitFor(() => expect(result.current.markAsUnreadMutation.isSuccess).toBe(true));
    expect(chain.update).toHaveBeenCalledWith({ is_read: false });
    expect(chain.eq).toHaveBeenCalledWith('id', 'alert-2');
  });
});
