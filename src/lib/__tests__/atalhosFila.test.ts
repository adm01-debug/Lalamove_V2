import { describe, expect, it } from 'vitest';
import { decidirAtalhoFila, vizinhoNaFila } from '@/lib/atalhosFila';
import { SHORTCUTS, validarAtalhos } from '@/lib/shortcuts';

/**
 * UX-133: `a`, `x`, `j` e `k` estavam na ajuda de teclado e nao existiam no
 * codigo. O teste cobre a traducao tecla -> acao e o avanco do foco.
 */

function elemento(tag: string, extra: Record<string, unknown> = {}) {
  const el = { tagName: tag, ...extra } as unknown as HTMLElement;
  return el;
}

describe('decidirAtalhoFila (UX-133)', () => {
  it('mapeia as quatro teclas', () => {
    expect(decidirAtalhoFila({ tecla: 'a', alvo: null })).toBe('aprovar');
    expect(decidirAtalhoFila({ tecla: 'x', alvo: null })).toBe('rejeitar');
    expect(decidirAtalhoFila({ tecla: 'j', alvo: null })).toBe('proximo');
    expect(decidirAtalhoFila({ tecla: 'k', alvo: null })).toBe('anterior');
  });

  it('nao depende de caixa', () => {
    expect(decidirAtalhoFila({ tecla: 'A', alvo: null })).toBe('aprovar');
  });

  it('ignora outra tecla', () => {
    expect(decidirAtalhoFila({ tecla: 'z', alvo: null })).toBeNull();
  });

  it('ignora quando ha modificador', () => {
    expect(decidirAtalhoFila({ tecla: 'a', alvo: null, ctrlKey: true })).toBeNull();
    expect(decidirAtalhoFila({ tecla: 'a', alvo: null, metaKey: true })).toBeNull();
    expect(decidirAtalhoFila({ tecla: 'a', alvo: null, altKey: true })).toBeNull();
  });

  it('nao rouba a tecla de quem esta digitando a justificativa', () => {
    expect(decidirAtalhoFila({ tecla: 'a', alvo: elemento('TEXTAREA') })).toBeNull();
    expect(decidirAtalhoFila({ tecla: 'x', alvo: elemento('INPUT') })).toBeNull();
    expect(decidirAtalhoFila({ tecla: 'j', alvo: elemento('SELECT') })).toBeNull();
    expect(
      decidirAtalhoFila({ tecla: 'a', alvo: elemento('DIV', { isContentEditable: true }) }),
    ).toBeNull();
  });
});

describe('vizinhoNaFila (UX-133)', () => {
  const fila = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('desce e sobe um item', () => {
    expect(vizinhoNaFila(fila, 'a', 1)).toBe('b');
    expect(vizinhoNaFila(fila, 'c', -1)).toBe('b');
  });

  it('para na ponta em vez de sair da fila', () => {
    expect(vizinhoNaFila(fila, 'c', 1)).toBe('c');
    expect(vizinhoNaFila(fila, 'a', -1)).toBe('a');
  });

  it('sem foco, j vai ao primeiro e k ao ultimo', () => {
    expect(vizinhoNaFila(fila, '', 1)).toBe('a');
    expect(vizinhoNaFila(fila, '', -1)).toBe('c');
  });

  it('fila vazia nao quebra', () => {
    expect(vizinhoNaFila([], 'a', 1)).toBeNull();
  });
});

describe('registro central dos atalhos da fila', () => {
  it('os quatro atalhos estao publicados na categoria Aprovacoes', () => {
    const daFila = SHORTCUTS.filter((s) => s.category === 'Aprovações');
    expect(daFila.map((s) => s.id).sort()).toEqual([
      'fila-anterior',
      'fila-aprovar',
      'fila-proximo',
      'fila-rejeitar',
    ]);
  });

  it('nao colidem com os atalhos de navegacao', () => {
    expect(validarAtalhos()).toEqual([]);
  });
});
