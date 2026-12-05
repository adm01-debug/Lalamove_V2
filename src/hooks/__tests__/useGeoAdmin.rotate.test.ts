import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

const invokeMock = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invokeMock(...args) } },
}));

import { useRotateMapboxToken } from '@/hooks/useGeoAdmin';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return createElement(QueryClientProvider, { client: qc }, children);
}

/**
 * Etapa 281: a rotacao existia so na edge. O teste garante que a tela consegue chama-la
 * e que erro do corpo (que nao vem como `error` do supabase-js) chega como excecao.
 */
describe('useRotateMapboxToken (etapa 281)', () => {
  beforeEach(() => invokeMock.mockReset());

  it('chama geo-admin com a acao e devolve o resultado', async () => {
    invokeMock.mockResolvedValue({ data: { would_change: true }, error: null });
    const { result } = renderHook(() => useRotateMapboxToken(), { wrapper });
    const out = await result.current.mutateAsync({ action: 'rotate-mapbox-token', dry_run: true });
    expect(invokeMock).toHaveBeenCalledWith('geo-admin', {
      body: { action: 'rotate-mapbox-token', dry_run: true },
    });
    expect(out.would_change).toBe(true);
  });

  it('transforma erro de negocio do corpo em excecao', async () => {
    invokeMock.mockResolvedValue({ data: { error: 'Forbidden: requires admin role' }, error: null });
    const { result } = renderHook(() => useRotateMapboxToken(), { wrapper });
    await expect(result.current.mutateAsync({ action: 'rotate-mapbox-token' })).rejects.toThrow(
      /requires admin/,
    );
  });

  it('propaga falha de transporte', async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error('network') });
    const { result } = renderHook(() => useRotateMapboxToken(), { wrapper });
    await expect(result.current.mutateAsync({ action: 'rotate-mapbox-token' })).rejects.toThrow('network');
    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
  });
});
