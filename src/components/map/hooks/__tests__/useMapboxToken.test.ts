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
    expect(result.current.loading).toBe(false);
    expect(invokeMock).toHaveBeenCalledWith('get-mapbox-token');
  });

  // A-039: o silêncio deixava o LiveMap com `error === null` e `loading` para
  // sempre — spinner eterno sem dizer ao operador o que houve.
  it('expõe mensagem de sessão expirada quando a edge recusa com 401', async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: { message: 'Unauthorized', context: { status: 401 } },
    });

    const { result } = renderHook(() => useMapboxToken());

    await waitFor(() => {
      expect(result.current.error).toBe('Sessão expirada — entre novamente para carregar o mapa');
    });
    expect(result.current.mapboxToken).toBeNull();
    expect(result.current.loading).toBe(false);
    // 401 não melhora com nova tentativa.
    expect(invokeMock).toHaveBeenCalledTimes(1);
  });

  it('tenta de novo (no máximo 2 vezes) quando o servidor falha com 5xx', async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: { message: 'boom', context: { status: 503 } },
    });

    const { result } = renderHook(() => useMapboxToken());

    await waitFor(
      () => expect(result.current.error).toBe('Servidor do mapa indisponível'),
      { timeout: 3000 },
    );
    expect(invokeMock).toHaveBeenCalledTimes(3);
    expect(result.current.loading).toBe(false);
  });

  it('sai do estado de carregamento mesmo quando o token nunca chega', async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error('boom') });

    const { result } = renderHook(() => useMapboxToken());

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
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
