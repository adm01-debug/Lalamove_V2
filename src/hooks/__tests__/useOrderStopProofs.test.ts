import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { useOrderStopProofs } from '../useOrderStopProofs';

const mockEq = vi.fn();
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn<(table: string) => { select: typeof mockSelect }>()
  .mockReturnValue({ select: mockSelect });

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (table: string) => mockFrom(table) },
}));

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
}

describe('useOrderStopProofs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('busca os comprovantes do pedido aberto', async () => {
    const proofs = [{ id: 'proof-1', stop_id: 'stop-1' }];
    mockEq.mockResolvedValue({ data: proofs, error: null });
    const { result } = renderHook(() => useOrderStopProofs('order-1', true), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockFrom).toHaveBeenCalledWith('lalamove_stop_proofs');
    expect(mockSelect).toHaveBeenCalledWith(expect.stringContaining('delivery_code'));
    expect(mockEq).toHaveBeenCalledWith('order_id', 'order-1');
    expect(result.current.data).toEqual(proofs);
  });

  it.each([[undefined, true], ['order-1', false]] as const)(
    'não busca sem pedido ou com o modal fechado',
    (orderId, open) => {
      renderHook(() => useOrderStopProofs(orderId, open), { wrapper: createWrapper() });
      expect(mockFrom).not.toHaveBeenCalled();
    },
  );

  it('propaga erros da consulta', async () => {
    const error = new Error('Falha ao buscar comprovantes');
    mockEq.mockResolvedValue({ data: null, error });
    const { result } = renderHook(() => useOrderStopProofs('order-1', true), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(error);
  });
});
