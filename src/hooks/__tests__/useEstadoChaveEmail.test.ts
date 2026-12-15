import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn() },
}));

import { useEstadoChaveEmail } from '../useEstadoChaveEmail';
import { supabase } from '@/integrations/supabase/client';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useEstadoChaveEmail', () => {
  beforeEach(() => vi.clearAllMocks());

  it('consulta a RPC e devolve a chave como não configurada', async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: [{ chave: 'RESEND_API_KEY', configurada: false }],
      error: null,
    } as never);

    const { result } = renderHook(() => useEstadoChaveEmail(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(supabase.rpc).toHaveBeenCalledWith('alertas_email_sem_chave');
    expect(result.current.data).toEqual([{ chave: 'RESEND_API_KEY', configurada: false }]);
  });

  it('erro da RPC não vira lista vazia silenciosa', async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: null,
      error: { message: 'permission denied for function alertas_email_sem_chave' },
    } as never);

    const { result } = renderHook(() => useEstadoChaveEmail(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeTruthy();
  });
});
