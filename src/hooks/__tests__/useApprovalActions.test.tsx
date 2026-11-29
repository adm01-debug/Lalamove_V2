import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

type Chamada = { fn: string; args: Record<string, unknown> };
const rpcs: Chamada[] = [];
let resposta: { data: unknown; error: unknown } = { data: { ok: true }, error: null };

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (fn: string, args: Record<string, unknown>) => {
      rpcs.push({ fn, args });
      return Promise.resolve(resposta);
    },
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn() } }));
vi.mock('@/hooks/useGlobalUndo', () => ({ showUndoToast: vi.fn() }));

import { useApprovalActions } from '../useApprovalActions';

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(QueryClientProvider, { client: new QueryClient() }, children);

describe('etapa 122: decisao da fila de aprovacao em uma RPC', () => {
  beforeEach(() => { rpcs.length = 0; resposta = { data: { ok: true }, error: null }; });

  it('aprovar chama a RPC transacional com as guardas de concorrencia', async () => {
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.approveMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1' });
    });
    expect(rpcs).toHaveLength(1);
    expect(rpcs[0].fn).toBe('decide_driver_approval');
    expect(rpcs[0].args).toMatchObject({
      _approval_id: 'a1',
      _decision: 'APPROVE',
      _expected_queue_status: 'PENDING',
      _expected_driver_status: 'PENDING_APPROVAL',
    });
  });

  it('fila ja decidida devolve ALREADY_DECIDED e a mutacao vira erro tratado', async () => {
    resposta = { data: { ok: false, reason: 'ALREADY_DECIDED' }, error: null };
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.rejectMutation
        .mutateAsync({ approvalId: 'a1', driverId: 'd1', notes: 'x' })
        .catch(() => undefined);
    });
    await waitFor(() => expect(result.current.rejectMutation.isError).toBe(true));
    // Uma unica ida ao banco: fila e cadastro do motorista na mesma transacao.
    expect(rpcs).toHaveLength(1);
  });

  it('whitelist e blacklist usam a mesma RPC com o status alvo', async () => {
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.whitelistMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1' });
    });
    await act(async () => {
      await result.current.blacklistMutation.mutateAsync({ approvalId: 'a2', driverId: 'd2', reason: 'fraude' });
    });
    expect(rpcs.map((r) => r.args._driver_status)).toEqual(['WHITELIST', 'BLACKLIST']);
  });
});
