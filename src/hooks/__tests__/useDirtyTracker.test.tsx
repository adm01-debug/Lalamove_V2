import { describe, expect, it, vi, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDirtyTracker, useGuardDeSaida } from '@/hooks/useDirtyTracker';

/**
 * UX-142: os dois hooks que seguram o usuario com dado nao salvo (`useDirtyTracker`
 * compara com o valor inicial, `useGuardDeSaida` registra o `beforeunload`) nunca
 * tiveram teste. Sem eles, F5 e fechar aba descartam o pedido em silencio.
 */
const INICIAL = { origem: '', destino: '' };

describe('useDirtyTracker (UX-127)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('nao marca sujo quando o valor e igual ao inicial', () => {
    const { result } = renderHook(() => useDirtyTracker(INICIAL, INICIAL));
    expect(result.current).toBe(false);
  });

  it('marca sujo quando um campo muda', () => {
    const { result } = renderHook(() => useDirtyTracker({ ...INICIAL, origem: 'Rua A' }, INICIAL));
    expect(result.current).toBe(true);
  });

  it('volta a limpo quando o valor retorna ao inicial (reset do form)', () => {
    const { result, rerender } = renderHook(({ atual }) => useDirtyTracker(atual, INICIAL), {
      initialProps: { atual: { ...INICIAL, origem: 'Rua A' } },
    });
    expect(result.current).toBe(true);
    rerender({ atual: INICIAL });
    expect(result.current).toBe(false);
  });

  it('trata arrays de string como sujos apenas quando mudam', () => {
    const inicial = { paradas: ['A'] };
    const { result, rerender } = renderHook(({ atual }) => useDirtyTracker(atual, inicial), {
      initialProps: { atual: { paradas: ['A'] } },
    });
    expect(result.current).toBe(false);
    rerender({ atual: { paradas: ['A', 'B'] } });
    expect(result.current).toBe(true);
  });
});

describe('useGuardDeSaida (UX-126)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('nao registra beforeunload quando o form esta limpo', () => {
    const add = vi.spyOn(window, 'addEventListener');
    renderHook(() => useGuardDeSaida(false));
    expect(add.mock.calls.filter(([tipo]) => tipo === 'beforeunload')).toHaveLength(0);
  });

  it('registra beforeunload quando ha dado nao salvo', () => {
    const add = vi.spyOn(window, 'addEventListener');
    renderHook(() => useGuardDeSaida(true));
    expect(add.mock.calls.filter(([tipo]) => tipo === 'beforeunload')).toHaveLength(1);
  });

  it('impede a saida padrao quando ha dado nao salvo', () => {
    renderHook(() => useGuardDeSaida(true));
    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
  });

  it('nao interfere na saida quando o form esta limpo', () => {
    renderHook(() => useGuardDeSaida(false));
    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(false);
  });

  it('remove o listener quando o form volta a ficar limpo', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { rerender } = renderHook(({ sujo }) => useGuardDeSaida(sujo), {
      initialProps: { sujo: true },
    });
    rerender({ sujo: false });
    expect(remove.mock.calls.filter(([tipo]) => tipo === 'beforeunload')).toHaveLength(1);
    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(false);
  });

  it('remove o listener ao desmontar (fechar o dialogo)', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useGuardDeSaida(true));
    unmount();
    expect(remove.mock.calls.filter(([tipo]) => tipo === 'beforeunload')).toHaveLength(1);
  });
});
