import { beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';

const banco = vi.hoisted(() => ({
  linhas: [] as Array<{ id: string }>,
  recusa: null as unknown,
}));

vi.mock('@/integrations/supabase/client', () => {
  // Cadeia unica: qualquer filtro devolve o proprio builder; o `await` entrega as linhas.
  const cadeia = (): unknown =>
    new Proxy(
      {},
      {
        get: (_alvo, nome) =>
          nome === 'then'
            ? (ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) =>
                Promise.resolve({ data: banco.linhas, error: null, count: 0 }).then(ok, falha)
            : () => cadeia(),
      },
    );
  return {
    supabase: {
      from: () => cadeia(),
      rpc: () => cadeia(),
      functions: { invoke: async () => ({ data: null, error: banco.recusa }) },
    },
  };
});
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasRole: () => true, isManagerOrAbove: () => true }),
}));

import { toast } from 'sonner';
import { useUserDevices } from '@/hooks/useUserDevices';
import { useWebAuthn } from '@/hooks/useWebAuthn';
import { useUpdateAlertConfiguration } from '@/hooks/useAlertConfigurations';
import { updateIpWhitelist } from '@/services/ipWhitelist';
import { useOrderActionsController } from '@/components/orders/orderDetail/useOrderActionsController';
import type { Order } from '@/types';

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(
    QueryClientProvider,
    { client: new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } }) },
    children,
  );

beforeEach(() => {
  vi.clearAllMocks();
  banco.linhas = [];
  banco.recusa = null;
});

type Acao = (arg: never) => unknown;

describe('E008: zero linha gravada nunca vira "salvo"', () => {
  it.each([
    ['confiar no dispositivo', () => useUserDevices().trustDevice, 'd1'],
    ['remover dispositivo', () => useUserDevices().removeDevice, 'd1'],
    ['renomear dispositivo', () => useUserDevices().renameDevice, { deviceId: 'd1', name: 'n' }],
    ['remover passkey', () => useWebAuthn().removePasskey, 'p1'],
    ['renomear passkey', () => useWebAuthn().renamePasskey, { passkeyId: 'p1', name: 'n' }],
  ])('%s', async (_nome, usar, arg) => {
    const { result } = renderHook(usar as () => Acao, { wrapper });
    await act(async () => {
      result.current(arg as never);
    });
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('editar configuracao de alerta', async () => {
    const { result } = renderHook(() => useUpdateAlertConfiguration(), { wrapper });
    await act(async () => {
      result.current.mutate({ id: 'c1', updates: {} });
    });
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('editar IP permitido', async () => {
    await expect(updateIpWhitelist('i1', {})).rejects.toThrow();
    banco.linhas = [{ id: 'i1' }];
    await expect(updateIpWhitelist('i1', {})).resolves.toBeUndefined();
  });
});

describe('E014: a recusa da acao no pedido mostra o motivo', () => {
  const pedido = { id: 'o1', status: 'ON_GOING' } as unknown as Order;

  it.each([
    ['changeDriverMutation', { orderId: 'o1', driverLalamoveId: 'x', reason: 'r' }, 403],
    ['changeDriverMutation', { orderId: 'o1', driverLalamoveId: 'x', reason: 'r' }, 422],
    ['priorityMutation', { orderId: 'o1', amount: '10', reason: 'r' }, 403],
    ['priorityMutation', { orderId: 'o1', amount: '10', reason: 'r' }, 422],
  ] as const)('%s com %o e status %i', async (acao, variaveis, status) => {
    banco.recusa = new FunctionsHttpError(
      new Response(JSON.stringify({ error: 'Motivo em portugues' }), { status }),
    );
    const { result } = renderHook(() => useOrderActionsController(pedido, vi.fn()), { wrapper });
    await act(async () => {
      result.current[acao].mutate(variaveis as never);
    });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.any(String), { description: 'Motivo em portugues' }),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });
});
