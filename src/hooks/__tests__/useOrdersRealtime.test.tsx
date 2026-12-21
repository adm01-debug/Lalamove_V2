import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

type CallbackRealtime = { tipo: string; filtro: unknown; cb: (payload: unknown) => void };
type CanalFalso = {
  topic: string;
  callbacks: CallbackRealtime[];
  subscribed: boolean;
  on: (tipo: string, filtro: unknown, cb: (payload: unknown) => void) => CanalFalso;
  subscribe: () => CanalFalso;
};

const realtime = vi.hoisted(() => {
  const channels: CanalFalso[] = [];
  const channel = (topic: string): CanalFalso => {
    const existente = channels.find((c) => c.topic === topic);
    if (existente) return existente;
    const criado: CanalFalso = {
      topic,
      callbacks: [],
      subscribed: false,
      on(tipo, filtro, cb) {
        criado.callbacks.push({ tipo, filtro, cb });
        return criado;
      },
      subscribe() {
        criado.subscribed = true;
        return criado;
      },
    };
    channels.push(criado);
    return criado;
  };
  const removeChannel = (alvo: CanalFalso) => {
    const i = channels.indexOf(alvo);
    if (i >= 0) channels.splice(i, 1);
  };
  return { channels, channel, removeChannel };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { channel: realtime.channel, removeChannel: realtime.removeChannel },
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), warning: vi.fn(), info: vi.fn(), success: vi.fn() },
}));

import { useOrdersRealtime } from '../useRealtimeSubscriptions';

function wrapperCom(qc: QueryClient) {
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);
}

describe('useOrdersRealtime (item 255)', () => {
  beforeEach(() => {
    realtime.channels.length = 0;
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('assina lalamove_orders e invalida pedidos, lista e contagens', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const invalidar = vi.spyOn(qc, 'invalidateQueries');

    renderHook(() => useOrdersRealtime(true), { wrapper: wrapperCom(qc) });
    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(realtime.channels).toHaveLength(1);
    const canal = realtime.channels[0];
    expect(canal.subscribed).toBe(true);

    const assinatura = canal.callbacks.find((c) => c.tipo === 'postgres_changes');
    expect(assinatura).toBeDefined();
    expect(assinatura?.filtro).toEqual({ event: '*', schema: 'public', table: 'lalamove_orders' });

    act(() => {
      assinatura!.cb({ eventType: 'UPDATE' });
    });

    const chaves = invalidar.mock.calls.map(([arg]) => (arg as { queryKey: unknown[] }).queryKey);
    expect(chaves).toEqual(expect.arrayContaining([['orders'], ['recent-orders'], ['order-stats']]));
  });

  it('nao abre canal quando desligado (sem usuario)', () => {
    const qc = new QueryClient();
    renderHook(() => useOrdersRealtime(false), { wrapper: wrapperCom(qc) });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(realtime.channels).toHaveLength(0);
  });

  it('remove o canal ao desmontar', () => {
    const qc = new QueryClient();
    const { unmount } = renderHook(() => useOrdersRealtime(true), { wrapper: wrapperCom(qc) });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(realtime.channels).toHaveLength(1);
    unmount();
    expect(realtime.channels).toHaveLength(0);
  });
});
