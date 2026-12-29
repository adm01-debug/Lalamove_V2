import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn() },
}));

import { supabase } from '@/integrations/supabase/client';

function chainable(value: unknown) {
  const self: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'maybeSingle']) self[m] = vi.fn().mockReturnValue(self);
  self.maybeSingle = vi.fn().mockResolvedValue(value);
  return self;
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

const pedidoDaLista = {
  id: 'ord-1', lalamoveId: 'LLM-1', status: 'PENDING',
  pickupAddress: 'Rua A', deliveryAddress: 'Rua B',
  customerName: 'Maria', customerPhone: '1199',
  createdAt: '2026-03-15T09:00:00Z', updatedAt: '2026-03-15T09:00:00Z',
} as never;

describe('usePedidoPorId (UX-147)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('usa o objeto da lista sem consultar o banco', async () => {
    const { usePedidoPorId } = await import('../useRecentOrders');
    const { result } = renderHook(
      () => usePedidoPorId('ord-1', [pedidoDaLista]),
      { wrapper: createWrapper() },
    );
    expect(result.current.pedido?.id).toBe('ord-1');
    expect(result.current.buscando).toBe(false);
    expect(result.current.naoEncontrado).toBe(false);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('busca no banco quando o pedido nao esta na pagina e abre o detalhe', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({
        data: {
          id: 'ord-77', lalamove_id: 'LLM-77', status: 'COMPLETED',
          pickup_address: 'Rua A, 1', delivery_address: 'Rua B, 2',
          customer_name: 'Joao', customer_phone: '1198',
          created_at: '2026-03-15T09:00:00Z', updated_at: '2026-03-15T10:00:00Z',
        },
        error: null,
      }),
    );
    const { usePedidoPorId } = await import('../useRecentOrders');
    const { result } = renderHook(
      () => usePedidoPorId('ord-77', []),
      { wrapper: createWrapper() },
    );
    await vi.waitFor(() => expect(result.current.pedido?.id).toBe('ord-77'));
    expect(result.current.pedido?.lalamoveId).toBe('LLM-77');
    expect(result.current.buscando).toBe(false);
    expect(result.current.naoEncontrado).toBe(false);
    expect(supabase.from).toHaveBeenCalledWith('lalamove_orders');
  });

  it('marca naoEncontrado quando o id nao existe mais', async () => {
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue(
      chainable({ data: null, error: null }),
    );
    const { usePedidoPorId } = await import('../useRecentOrders');
    const { result } = renderHook(
      () => usePedidoPorId('ord-sumiu', []),
      { wrapper: createWrapper() },
    );
    await vi.waitFor(() => expect(result.current.naoEncontrado).toBe(true));
    expect(result.current.pedido).toBeNull();
    expect(result.current.buscando).toBe(false);
  });

  it('sem id nao busca nada', async () => {
    const { usePedidoPorId } = await import('../useRecentOrders');
    const { result } = renderHook(
      () => usePedidoPorId(null, []),
      { wrapper: createWrapper() },
    );
    expect(result.current).toEqual({ pedido: null, buscando: false, naoEncontrado: false });
    expect(supabase.from).not.toHaveBeenCalled();
  });
});
