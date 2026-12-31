import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const selects = vi.hoisted(() => [] as { tabela: string; colunas: string }[]);

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const consulta: Record<string, unknown> = {
        then: (ok: (r: { data: unknown[]; error: null }) => unknown) => Promise.resolve({ data: [], error: null }).then(ok),
      };
      for (const metodo of ['order', 'limit', 'eq', 'gte', 'lte', 'in']) consulta[metodo] = () => consulta;
      consulta.select = (colunas: string) => {
        selects.push({ tabela, colunas });
        return consulta;
      };
      return consulta;
    },
  },
}));

import { useNotificationHistory } from './useNotificationHistory';

describe('useNotificationHistory — telefone pela visao', () => {
  it('nao pede recipient_phone a tabela: o banco recusa a consulta inteira', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useNotificationHistory({}), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const comTelefone = selects.filter((s) => s.colunas.includes('recipient_phone')).map((s) => s.tabela);
    expect(comTelefone).toEqual(['notification_messages_operator_view']);
  });
});
