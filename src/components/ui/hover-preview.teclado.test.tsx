/**
 * WCAG 2.1.1 (Teclado) e 1.4.13 (Conteudo em hover ou foco): o HoverPreview so
 * tinha onMouseEnter/onMouseLeave. Quem navega por teclado — e quem usa leitor
 * de tela — nunca via a previa do pedido na tabela do painel
 * (OrdersTableDesktop.tsx:76), embora o gatilho tenha um <Link> focavel.
 */
import type { ReactNode } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';

// Mesmo padrao dos outros testes do repo: sem isto a animacao de saida do
// AnimatePresence mantem a previa no DOM e o teste de fechamento nao mede nada.
vi.mock('framer-motion', async () => {
  const React = await import('react');
  const passthrough = ({ children }: { children?: ReactNode }) =>
    React.createElement('div', null, children);
  return {
    motion: { div: passthrough },
    AnimatePresence: ({ children }: { children?: ReactNode }) =>
      React.createElement(React.Fragment, null, children),
  };
});

const { HoverPreview } = await import('./hover-preview');

afterEach(cleanup);

function montar() {
  return render(
    <HoverPreview
      trigger={<a href="#alvo">PEDIDO-1</a>}
      preview={<p>Previa do pedido</p>}
    />,
  );
}

describe('HoverPreview — acesso por teclado', () => {
  it('focar o gatilho abre a previa', () => {
    montar();
    expect(screen.queryByText('Previa do pedido')).toBeNull();
    fireEvent.focus(screen.getByText('PEDIDO-1'));
    expect(screen.getByText('Previa do pedido')).toBeTruthy();
  });

  it('tirar o foco fecha a previa', () => {
    montar();
    const gatilho = screen.getByText('PEDIDO-1');
    fireEvent.focus(gatilho);
    expect(screen.getByText('Previa do pedido')).toBeTruthy();
    fireEvent.blur(gatilho);
    expect(screen.queryByText('Previa do pedido')).toBeNull();
  });

  it('Esc fecha a previa sem tirar o foco do gatilho (1.4.13 dismissible)', () => {
    montar();
    const gatilho = screen.getByText('PEDIDO-1');
    gatilho.focus();
    fireEvent.focus(gatilho);
    expect(screen.getByText('Previa do pedido')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Previa do pedido')).toBeNull();
    expect(document.activeElement).toBe(gatilho);
  });

  it('o mouse continua funcionando como antes, com atraso', () => {
    vi.useFakeTimers();
    try {
      const { container } = montar();
      const caixa = container.firstElementChild as HTMLElement;
      fireEvent.mouseEnter(caixa);
      // O caminho do mouse tem atraso; o do foco, nao.
      expect(screen.queryByText('Previa do pedido')).toBeNull();
      act(() => { vi.advanceTimersByTime(300); });
      expect(screen.getByText('Previa do pedido')).toBeTruthy();
      fireEvent.mouseLeave(caixa);
      expect(screen.queryByText('Previa do pedido')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
