import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { formatarTituloDaAba, TITULO_BASE, useDocumentTitle } from '../useDocumentTitle';

describe('ux-067 — titulo da aba por rota', () => {
  it('combina o titulo da rota com o nome do produto', () => {
    expect(formatarTituloDaAba('Pedidos')).toBe(`Pedidos | ${TITULO_BASE}`);
  });

  it('sem titulo devolve o titulo base, sem barra solta', () => {
    expect(formatarTituloDaAba('')).toBe(TITULO_BASE);
    expect(formatarTituloDaAba(null)).toBe(TITULO_BASE);
    expect(formatarTituloDaAba('   ')).toBe(TITULO_BASE);
  });

  it('UX-056: com secao intercala a area entre a tela e o produto', () => {
    expect(formatarTituloDaAba('Pedidos', 'Operações')).toBe(
      `Pedidos · Operações · ${TITULO_BASE}`,
    );
    expect(formatarTituloDaAba('Pedidos', '   ')).toBe(`Pedidos | ${TITULO_BASE}`);
    expect(formatarTituloDaAba('Pedidos', null)).toBe(`Pedidos | ${TITULO_BASE}`);
  });

  it('UX-056: a secao entra no titulo do documento e some quando a rota nao tem area', () => {
    document.title = 'origem';
    const { rerender } = renderHook(({ s }) => useDocumentTitle('Pedidos', s), {
      initialProps: { s: 'Operações' as string | null },
    });
    expect(document.title).toBe(`Pedidos · Operações · ${TITULO_BASE}`);
    rerender({ s: null });
    expect(document.title).toBe(`Pedidos | ${TITULO_BASE}`);
  });

  it('aplica no documento e troca quando a rota muda', () => {
    document.title = 'origem';
    const { rerender } = renderHook(({ t }) => useDocumentTitle(t), {
      initialProps: { t: 'Pedidos' },
    });
    expect(document.title).toBe(`Pedidos | ${TITULO_BASE}`);
    rerender({ t: 'Motoristas' });
    expect(document.title).toBe(`Motoristas | ${TITULO_BASE}`);
  });

  it('ao desmontar volta ao titulo que existia antes (sai do layout para /auth)', () => {
    document.title = 'origem';
    const { unmount } = renderHook(() => useDocumentTitle('Pedidos'));
    expect(document.title).not.toBe('origem');
    unmount();
    expect(document.title).toBe('origem');
  });
});