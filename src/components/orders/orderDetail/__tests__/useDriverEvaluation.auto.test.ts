import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

/**
 * Item 759: `useEvaluateDriverOnAssignment` existia e nunca era chamado — o
 * motorista so era avaliado se o operador clicasse "Avaliar Motorista".
 * O risco de um motorista ruim so aparecia depois do problema.
 *
 * Guardas do teste: avalia uma vez quando o pedido ja tem motorista e nao ha
 * avaliacao previa; nao avalia quando o par ja foi avaliado no banco.
 */
const chamadas = vi.fn();
let linhasExistentes: { id: string }[] = [];

vi.mock('@/hooks/useEvaluateDriver', async () => {
  const real = await vi.importActual<Record<string, unknown>>('@/hooks/useEvaluateDriver');
  return {
    ...real,
    useEvaluateDriver: () => ({ mutateAsync: vi.fn(), isPending: false, data: undefined }),
    useEvaluateDriverOnAssignment: () => ({
      evaluateOnAssignment: chamadas,
      isEvaluating: false,
      lastResult: undefined,
      error: null,
    }),
  };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({ limit: async () => ({ data: linhasExistentes, error: null }) }),
        }),
      }),
    }),
  },
}));

vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), warning: vi.fn() }) }));

import { useDriverEvaluation } from '../useDriverEvaluation';

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createElement(QueryClientProvider, { client }, children);
}

const pedido = { id: 'ord-1', driverId: 'drv-9', driverName: 'Carlos Souza' } as never;

describe('item 759 — avaliacao automatica na atribuicao', () => {
  beforeEach(() => {
    chamadas.mockReset();
    linhasExistentes = [];
  });

  it('avalia uma unica vez quando nao existe avaliacao previa', async () => {
    renderHook(() => useDriverEvaluation(pedido), { wrapper });
    await waitFor(() => expect(chamadas).toHaveBeenCalledTimes(1));
    expect(chamadas).toHaveBeenCalledWith('drv-9', 'ord-1', { name: 'Carlos Souza' });
  });

  it('nao avalia de novo quando o par pedido+motorista ja tem avaliacao', async () => {
    linhasExistentes = [{ id: 'ev-1' }];
    renderHook(() => useDriverEvaluation(pedido), { wrapper });
    await new Promise((r) => setTimeout(r, 80));
    expect(chamadas).not.toHaveBeenCalled();
  });

  it('nao avalia pedido sem motorista', async () => {
    renderHook(() => useDriverEvaluation({ id: 'ord-2' } as never), { wrapper });
    await new Promise((r) => setTimeout(r, 80));
    expect(chamadas).not.toHaveBeenCalled();
  });
});
