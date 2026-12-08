import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useListaProgressiva } from '@/hooks/useListaProgressiva';

class ObservadorFalso {
  static instancias: ObservadorFalso[] = [];
  callback: IntersectionObserverCallback;
  alvo: Element | null = null;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    ObservadorFalso.instancias.push(this);
  }
  observe(alvo: Element) { this.alvo = alvo; }
  disconnect() { this.alvo = null; }
  unobserve() {}
  takeRecords() { return []; }
  disparar(isIntersecting: boolean) {
    this.callback([{ isIntersecting } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}

describe('useListaProgressiva (etapa 90)', () => {
  beforeEach(() => {
    ObservadorFalso.instancias = [];
    vi.stubGlobal('IntersectionObserver', ObservadorFalso);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renderiza a primeira leva e informa quantos faltam', () => {
    const { result } = renderHook(() => useListaProgressiva(900));
    expect(result.current[0].visiveis).toBe(30);
    expect(result.current[0].restantes).toBe(870);
    expect(result.current[0].temMais).toBe(true);
  });

  it('cresce de passo em passo ate o total e para', () => {
    const { result } = renderHook(() => useListaProgressiva(75, { passo: 30, inicial: 30 }));
    act(() => result.current[0].carregarMais());
    expect(result.current[0].visiveis).toBe(60);
    act(() => result.current[0].carregarMais());
    expect(result.current[0].visiveis).toBe(75);
    expect(result.current[0].temMais).toBe(false);
    act(() => result.current[0].carregarMais());
    expect(result.current[0].visiveis).toBe(75);
  });

  it('lista menor que o passo aparece inteira e sem botao', () => {
    const { result } = renderHook(() => useListaProgressiva(4));
    expect(result.current[0].visiveis).toBe(4);
    expect(result.current[0].temMais).toBe(false);
  });

  it('total invalido nao renderiza nada', () => {
    const { result } = renderHook(() => useListaProgressiva(Number.NaN));
    expect(result.current[0].visiveis).toBe(0);
    expect(result.current[0].temMais).toBe(false);
  });

  it('enxergar a sentinela carrega a proxima leva sozinho', () => {
    const { result } = renderHook(() => useListaProgressiva(120));
    const alvo = document.createElement('div');
    act(() => { result.current[1](alvo); });
    const observador = ObservadorFalso.instancias.at(-1);
    expect(observador?.alvo).toBe(alvo);
    act(() => observador?.disparar(true));
    expect(result.current[0].visiveis).toBe(60);
  });
});
