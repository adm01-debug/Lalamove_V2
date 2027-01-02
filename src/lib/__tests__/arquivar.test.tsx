/**
 * E167: os cinco "excluir" de dado de pessoa arquivam. Nenhum deles chama DELETE.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { rpc, apagar, from } = vi.hoisted(() => {
  const apagar = vi.fn();
  const consulta: Record<string, unknown> = { delete: apagar };
  for (const m of ['select', 'eq', 'in', 'is', 'gte', 'lte', 'order', 'range', 'limit', 'update', 'ilike', 'not']) {
    consulta[m] = () => consulta;
  }
  consulta.single = consulta.maybeSingle = async () => ({ data: null, error: null });
  consulta.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null, count: 0 }).then(ok);
  return { rpc: vi.fn(), apagar, from: vi.fn(() => consulta) };
});
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc, from, auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } },
}));

import { arquivarRegistro } from '@/lib/arquivar';
import { useContacts } from '@/hooks/useContacts';
import { useDeleteIncident } from '@/hooks/useIncidents';
import { useDeleteWebhook } from '@/hooks/useWebhookEvents';
import { useDeleteAlertConfiguration } from '@/hooks/useAlertConfigurations';
import { useRemoveNotificationOptout } from '@/hooks/useMessaging';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe('arquivar no lugar de apagar (E167)', () => {
  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ data: true, error: null });
    apagar.mockReset();
  });

  it.each<[string, () => (chave: string) => Promise<unknown>]>([
    ['contacts', () => useContacts().deleteContact],
    ['driver_incidents', () => useDeleteIncident().mutateAsync],
    ['webhook_events', () => useDeleteWebhook().mutateAsync],
    ['alert_configurations', () => useDeleteAlertConfiguration().mutateAsync],
    ['notification_optouts', () => useRemoveNotificationOptout().mutateAsync],
  ])('%s: a tela arquiva e não apaga', async (tabela, usar) => {
    const { result } = renderHook(usar, { wrapper });
    await act(async () => { await result.current('chave-1'); });
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith('arquivar_registro', { p_tabela: tabela, p_chave: 'chave-1' }));
    expect(apagar).not.toHaveBeenCalled();
  });

  it('recusa do banco (falso) vira erro, sem falso sucesso', async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(arquivarRegistro('contacts', 'x', 'nada arquivado')).rejects.toThrow('nada arquivado');
  });

  it('erro do banco é repassado', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('42501') });
    await expect(arquivarRegistro('webhook_events', 'x', 'nada')).rejects.toThrow('42501');
  });
});
