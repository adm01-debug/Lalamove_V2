import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

type Filtro = { tabela: string; coluna: string; valor: unknown };

const filtros: Filtro[] = [];
const updates: Array<{ tabela: string; patch: Record<string, unknown> }> = [];
let linhasAfetadas = 1;

vi.mock('@/integrations/supabase/client', () => {
  const builder = (tabela: string) => {
    const b: Record<string, unknown> = {};
    let patch: Record<string, unknown> = {};
    b.update = (p: Record<string, unknown>) => { patch = p; return b; };
    b.eq = (coluna: string, valor: unknown) => { filtros.push({ tabela, coluna, valor }); return b; };
    b.select = () => {
      updates.push({ tabela, patch });
      return Promise.resolve({
        data: linhasAfetadas > 0 ? [{ id: 'a1' }] : [],
        error: null,
      });
    };
    return b;
  };
  return { supabase: { from: (tabela: string) => builder(tabela) } };
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn() } }));
vi.mock('@/hooks/useGlobalUndo', () => ({ showUndoToast: vi.fn() }));

import { useApprovalActions } from '../useApprovalActions';

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(QueryClientProvider, { client: new QueryClient() }, children);

describe('etapa 094: decisao da fila de aprovacao', () => {
  beforeEach(() => { filtros.length = 0; updates.length = 0; linhasAfetadas = 1; });

  it('aprovar so afeta a solicitacao ainda pendente', async () => {
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.approveMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1' });
    });
    expect(filtros).toContainEqual({ tabela: 'driver_approval_queue', coluna: 'status', valor: 'PENDING' });
    expect(filtros).toContainEqual({ tabela: 'drivers', coluna: 'status', valor: 'PENDING_APPROVAL' });
  });

  it('segunda decisao nao sobrescreve: fila ja decidida vira erro tratado', async () => {
    linhasAfetadas = 0;
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.rejectMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1', notes: 'x' }).catch(() => undefined);
    });
    await waitFor(() => expect(result.current.rejectMutation.isError).toBe(true));
    const tocouMotorista = updates.some((u) => u.tabela === 'drivers');
    expect(tocouMotorista).toBe(false);
  });
});
