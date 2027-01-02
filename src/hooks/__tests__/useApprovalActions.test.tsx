import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

type Filtro = { tabela: string; coluna: string; valor: unknown };

const db = vi.hoisted(() => ({ filtros: [] as Filtro[], updates: [] as Array<{ tabela: string; patch: Record<string, unknown> }>, rpcs: [] as Array<{ nome: string; params: Record<string, unknown> }> }));
const { filtros, updates, rpcs } = db;
let linhasAfetadas = 1;
let rpcAplicou = true;
let rpcErro: Error | null = null;
let motorista: Record<string, unknown> | null = null;
let motoristaLido = false;

vi.mock('@/integrations/supabase/client', () => {
  // Um builder por `from()`, como no cliente real — assim leitura (`select`
  // antes de qualquer `update`) e gravacao (`update` antes de `select`) nao
  // se misturam entre chamadas.
  return {
    supabase: {
      // Etapa 122: as escritas passaram para RPC transacional.
      rpc: async (nome: string, params: Record<string, unknown>) => {
        rpcs.push({ nome, params });
        return { data: rpcAplicou, error: rpcErro };
      },
      from: (tabela: string) => {
        type MockBuilder = {
          patch: Record<string, unknown>;
          gravando: boolean;
          colunas: string;
          update?: (patch: Record<string, unknown>) => MockBuilder;
          eq?: (coluna: string, valor: unknown) => MockBuilder;
          select?: (colunas: string) => unknown;
          then?: (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) => unknown;
          maybeSingle?: () => Promise<{ data: unknown; error: null }>;
        };
        const b: MockBuilder = { patch: {}, gravando: false, colunas: "" };
        b.update = (patch: Record<string, unknown>) => { b.patch = patch; b.gravando = true; return b; };
        b.eq = (coluna: string, valor: unknown) => { filtros.push({ tabela, coluna, valor }); return b; };
        b.select = (colunas: string) => {
          if (!b.gravando) { b.colunas = colunas; return b; }
          updates.push({ tabela, patch: b.patch });
          return Promise.resolve({ data: linhasAfetadas > 0 ? [{ id: 'a1' }] : [], error: null });
        };
        // `.update(...).eq(...).eq(...)` tambem e awaited direto, sem `.select()`.
        b.then = (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) => {
          updates.push({ tabela, patch: b.patch });
          return Promise.resolve({ data: null, error: null }).then(ok, fail);
        };
        b.maybeSingle = async () => {
          if (tabela === 'drivers' && b.colunas) motoristaLido = true;
          return { data: tabela === 'drivers' ? motorista : null, error: null };
        };
        return b;
      },
    },
  };
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn() } }));
const undo = vi.hoisted(() => ({ fn: undefined as undefined | (() => Promise<void>) }));
vi.mock('@/hooks/useGlobalUndo', () => ({
  showUndoToast: (_id: string, _t: string, fn: () => Promise<void>) => { undo.fn = fn; },
}));

import { toast } from 'sonner';
import { logger } from '@/utils/logger';
import { useApprovalActions } from '../useApprovalActions';

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(QueryClientProvider, { client: new QueryClient() }, children);

describe('etapa 094: decisao da fila de aprovacao', () => {
  beforeEach(() => { filtros.length = 0; updates.length = 0; rpcs.length = 0; linhasAfetadas = 1; rpcAplicou = true; rpcErro = null; motorista = null; undo.fn = undefined; });

  it('aprovar so afeta a solicitacao ainda pendente', async () => {
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.approveMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1' });
    });
    // Etapa 122: fila e cadastro sao gravados na mesma transacao, dentro do banco.
    expect(rpcs).toEqual([{ nome: 'aprovar_motorista_da_fila', params: { p_approval_id: 'a1', p_notes: 'Aprovado manualmente' } }]);
    expect(updates.some((u) => u.tabela === 'drivers')).toBe(false);
  });

  it('sem segundo fator a tela avisa que falta o 2FA em vez de "falhou"', async () => {
    // E166: a funcao no banco recusa (42501) quem entrou so com a senha.
    rpcErro = new Error('aprovacao de motorista exige segundo fator (2FA)');
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.approveMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1' }).catch(() => undefined);
    });
    await waitFor(() => expect(result.current.approveMutation.isError).toBe(true));
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('segundo fator (2FA)'));
    expect(logger.error).not.toHaveBeenCalled();
  });

  it.each([
    ['approveMutation', 'Falha ao aprovar'],
    ['rejectMutation', 'Falha ao rejeitar'],
  ] as const)('E018: falha comum em %s aparece na tela', async (mutacao, texto) => {
    rpcErro = new Error('falha de rede');
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current[mutacao].mutateAsync({ approvalId: 'a1', driverId: 'd1' }).catch(() => undefined);
    });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining(texto)));
  });

  it('segunda decisao nao sobrescreve: fila ja decidida vira erro tratado', async () => {
    rpcAplicou = false;
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.rejectMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1', notes: 'x' }).catch(() => undefined);
    });
    await waitFor(() => expect(result.current.rejectMutation.isError).toBe(true));
    const tocouMotorista = updates.some((u) => u.tabela === 'drivers');
    expect(tocouMotorista).toBe(false);
  });
});

describe('etapa 189: whitelist e blacklist sao reversiveis', () => {
  beforeEach(() => { filtros.length = 0; updates.length = 0; rpcs.length = 0; linhasAfetadas = 1; rpcAplicou = true; rpcErro = null; motorista = null; undo.fn = undefined; });

  it('blacklist captura o estado do motorista antes de sobrescrever risk_score e risk_level', async () => {
    motorista = { status: 'PENDING_APPROVAL', blacklisted: false, whitelisted: false, risk_level: 'HIGH', risk_score: 7, blacklist_reason: null };
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.blacklistMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1', reason: 'doc falso' });
    });
    expect(motoristaLido).toBe(true);
    // Etapa 122: a gravacao vai inteira numa RPC, sem update solto no cadastro.
    expect(rpcs).toEqual([{
      nome: 'classificar_motorista_da_fila',
      params: {
        p_approval_id: 'a1', p_queue_status: 'REJECTED', p_driver_status: 'BLACKLIST',
        p_risk_level: 'CRITICAL', p_risk_score: 10, p_notes: 'doc falso',
        p_blacklist_reason: 'doc falso', p_whitelisted: false,
      },
    }]);
    expect(updates.some((u) => u.tabela === 'drivers')).toBe(false);
    expect(undo.fn).toBeTypeOf('function');
  });

  it('desfazer devolve o motorista ao estado anterior, inclusive o score', async () => {
    motorista = { status: 'PENDING_APPROVAL', blacklisted: false, whitelisted: false, risk_level: 'HIGH', risk_score: 7, blacklist_reason: null };
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.blacklistMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1', reason: 'engano' });
    });
    updates.length = 0;
    await act(async () => { await undo.fn?.(); });
    const patch = updates.find((u) => u.tabela === 'drivers')?.patch;
    expect(patch).toMatchObject({ status: 'PENDING_APPROVAL', blacklisted: false, whitelisted: false, risk_level: 'HIGH', risk_score: 7 });
    expect(filtros).toContainEqual({ tabela: 'driver_approval_queue', coluna: 'status', valor: 'REJECTED' });
  });

  it('desfazer nao reabre solicitacao ja decidida por outra pessoa', async () => {
    motorista = { status: 'PENDING_APPROVAL', blacklisted: false, whitelisted: false, risk_level: 'HIGH', risk_score: 7, blacklist_reason: null };
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.whitelistMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1' });
    });
    updates.length = 0;
    linhasAfetadas = 0;
    await act(async () => { await undo.fn?.(); });
    expect(updates.some((u) => u.tabela === 'drivers')).toBe(false);
  });

  it('fila ja decidida nao remove o cartao nem grava no motorista', async () => {
    rpcAplicou = false;
    const { result } = renderHook(() => useApprovalActions(), { wrapper });
    await act(async () => {
      await result.current.blacklistMutation.mutateAsync({ approvalId: 'a1', driverId: 'd1' }).catch(() => undefined);
    });
    await waitFor(() => expect(result.current.blacklistMutation.isError).toBe(true));
    expect(updates.some((u) => u.tabela === 'drivers')).toBe(false);
    expect(undo.fn).toBeUndefined();
  });
});
