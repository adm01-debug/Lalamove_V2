import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useMapboxToken } from '../useMapboxToken';

const invokeMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: (...args: unknown[]) => invokeMock(...args),
    },
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

describe('useMapboxToken', () => {
  beforeEach(() => {
    invokeMock.mockReset();
  });

  it('retorna o token quando a edge function responde com sucesso', async () => {
    invokeMock.mockResolvedValue({ data: { token: 'pk.test.token' }, error: null });

    const { result } = renderHook(() => useMapboxToken());

    await waitFor(() => {
      expect(result.current.mapboxToken).toBe('pk.test.token');
    });
    expect(result.current.error).toBeNull();
    expect(invokeMock).toHaveBeenCalledWith('get-mapbox-token');
  });

  it('sessão expirada (401) mostra erro de sessão em vez de spinner eterno', async () => {
    // Antes este caso era "falha silenciosamente (mapbox é opcional)" e mantinha
    // o bug: sem token e sem mensagem o LiveMap ficava no overlay para sempre.
    const erro401 = Object.assign(new Error('Unauthorized'), { context: { status: 401 } });
    invokeMock.mockResolvedValue({ data: null, error: erro401 });

    const { result } = renderHook(() => useMapboxToken());

    await waitFor(() => {
      expect(result.current.error).toMatch(/Sessão expirada/);
    });
    expect(result.current.mapboxToken).toBeNull();
    expect(invokeMock).toHaveBeenCalledTimes(1); // 401 não repete: retry não resolve
  });

  it('erro 5xx repete no máximo 2 vezes e então reporta', async () => {
    const erro500 = Object.assign(new Error('boom'), { context: { status: 500 } });
    invokeMock.mockResolvedValue({ data: null, error: erro500 });

    const { result } = renderHook(() => useMapboxToken());

    await waitFor(
      () => {
        expect(result.current.error).toBeTruthy();
      },
      { timeout: 3000 },
    );
    // 1 tentativa + 2 retries
    expect(invokeMock).toHaveBeenCalledTimes(3);
    expect(result.current.mapboxToken).toBeNull();
  });

  it('define erro específico quando o token está ausente na resposta', async () => {
    invokeMock.mockResolvedValue({ data: {}, error: null });

    const { result } = renderHook(() => useMapboxToken());

    await waitFor(() => {
      expect(result.current.error).toBe('Token Mapbox não configurado');
    });
    expect(result.current.mapboxToken).toBeNull();
  });

  it('define erro quando invoke lança exceção', async () => {
    invokeMock.mockRejectedValue(new Error('network down'));

    const { result } = renderHook(() => useMapboxToken());

    await waitFor(() => {
      expect(result.current.error).toBe('Token Mapbox não disponível');
    });
    expect(result.current.mapboxToken).toBeNull();
  });

  it('descarta a resposta se o componente for desmontado antes do fetch (guarda cancelled)', async () => {
    let resolveFn: (v: unknown) => void = () => {};
    invokeMock.mockReturnValue(new Promise((resolve) => { resolveFn = resolve; }));

    const { result, unmount } = renderHook(() => useMapboxToken());
    unmount();
    resolveFn({ data: { token: 'late.token' }, error: null });
    await new Promise((r) => setTimeout(r, 10));

    expect(result.current.mapboxToken).toBeNull();
    expect(result.current.error).toBeNull();
  });
});
