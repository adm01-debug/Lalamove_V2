import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { qk } from '@/lib/queryKeys';
import { publicarUi } from '@/lib/uiChannel';
import { useSincroniaEntreAbas } from '../useSincroniaEntreAbas';

class FakeBroadcastChannel {
  static instancias: FakeBroadcastChannel[] = [];
  name: string;
  private ouvintes = new Set<(evento: MessageEvent) => void>();

  constructor(name: string) {
    this.name = name;
    FakeBroadcastChannel.instancias.push(this);
  }
  addEventListener(tipo: string, ouvinte: (evento: MessageEvent) => void) {
    if (tipo === 'message') this.ouvintes.add(ouvinte);
  }
  removeEventListener(tipo: string, ouvinte: (evento: MessageEvent) => void) {
    if (tipo === 'message') this.ouvintes.delete(ouvinte);
  }
  postMessage(dados: unknown) {
    for (const canal of FakeBroadcastChannel.instancias) {
      if (canal === this || canal.name !== this.name) continue;
      for (const ouvinte of canal.ouvintes) ouvinte({ data: dados } as MessageEvent);
    }
  }
  close() {
    this.ouvintes.clear();
  }
}

beforeEach(() => {
  FakeBroadcastChannel.instancias = [];
  vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useSincroniaEntreAbas (item 509)', () => {
  it('invalida pedidos e pedidos recentes quando outra aba cria um pedido', () => {
    const queryClient = new QueryClient();
    const invalidar = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { unmount } = renderHook(() => useSincroniaEntreAbas(), { wrapper });
    publicarUi({ tipo: 'pedido-criado', lalamoveId: 'XYZ' });

    expect(invalidar).toHaveBeenCalledWith({ queryKey: qk.orders.all() });
    expect(invalidar).toHaveBeenCalledWith({ queryKey: qk.recentOrders.all() });
    expect(invalidar).toHaveBeenCalledTimes(2);

    invalidar.mockClear();
    publicarUi({ tipo: 'menu-lateral', collapsed: true });
    expect(invalidar).not.toHaveBeenCalled();
    unmount();
  });
});
