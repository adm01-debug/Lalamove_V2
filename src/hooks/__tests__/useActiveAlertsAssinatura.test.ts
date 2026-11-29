import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { render } from '@testing-library/react';

const useAlertsRealtime = vi.fn();

vi.mock('../useRealtimeSubscriptions', () => ({
  useAlertsRealtime: (enabled: boolean) => useAlertsRealtime(enabled),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' }, session: null, loading: false }),
}));

import { useActiveAlerts, useAlertsRealtimeSubscription } from '../useActiveAlerts';

function wrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useActiveAlerts — assinatura em tempo real', () => {
  beforeEach(() => {
    useAlertsRealtime.mockClear();
  });

  it('ler alertas nao assina o canal (senao desmontar a tela mata o tempo real das outras)', () => {
    renderHook(() => useActiveAlerts(), { wrapper: wrapper() });
    expect(useAlertsRealtime).not.toHaveBeenCalled();
  });

  it('a assinatura dedicada e quem chama o canal, respeitando o enabled', () => {
    const ativo = renderHook(() => useAlertsRealtimeSubscription(true), { wrapper: wrapper() });
    expect(useAlertsRealtime).toHaveBeenLastCalledWith(true);

    ativo.unmount();
    render(createElement('div'));
    const inativo = renderHook(() => useAlertsRealtimeSubscription(false), { wrapper: wrapper() });
    expect(useAlertsRealtime).toHaveBeenLastCalledWith(false);
    inativo.unmount();
  });
});