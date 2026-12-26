import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Plus } from 'lucide-react';

import { FloatingActionButton } from '../floating-action-button';

const actions = [
  { icon: Plus, label: 'Novo pedido', onClick: vi.fn() },
  { icon: Plus, label: 'Nova cobranca', onClick: vi.fn() },
];

describe('FloatingActionButton - semantica de menu (etapa 122)', () => {
  it('o gatilho anuncia a acao correta e o estado do menu', () => {
    render(<FloatingActionButton actions={actions} />);

    const gatilho = screen.getByRole('button', { name: 'Abrir menu de ações' });
    expect(gatilho.getAttribute('aria-expanded')).toBe('false');
    expect(gatilho.getAttribute('aria-haspopup')).toBe('menu');

    fireEvent.click(gatilho);

    const aberto = screen.getByRole('button', { name: 'Fechar menu de ações' });
    expect(aberto.getAttribute('aria-expanded')).toBe('true');
  });

  it('as acoes ficam dentro de um menu com itens nomeados', () => {
    render(<FloatingActionButton actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu de ações' }));

    const menu = screen.getByRole('menu', { name: 'Ações rápidas' });
    expect(menu).toBeTruthy();
    expect(screen.getAllByRole('menuitem').length).toBe(actions.length);
  });

  it('Esc fecha o menu', () => {
    render(<FloatingActionButton actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu de ações' }));

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.getByRole('button', { name: 'Abrir menu de ações' })).toBeTruthy();
  });

  // 2.4.3 e 4.1.2: o bloco do menu vem antes do gatilho no DOM, entao ao abrir o
  // Tab seguinte saía do menu em vez de entrar; e role="menu" prometia navegacao
  // por setas que nao existia. O FAB aparece em toda tela interna (AppLayout).
  it('ao abrir, o foco entra no menu em vez de ficar no gatilho', () => {
    render(<FloatingActionButton actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu de ações' }));

    const itens = screen.getAllByRole('menuitem');
    expect(document.activeElement).toBe(itens[0]);
  });

  it('as setas andam pelos itens e dao a volta', () => {
    render(<FloatingActionButton actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu de ações' }));
    const itens = screen.getAllByRole('menuitem');

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(itens[1]);

    // Do ultimo para o primeiro: sem a volta, o teclado fica preso na ponta.
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(itens[0]);

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(itens[itens.length - 1]);
  });

  it('Home e End vao para as pontas', () => {
    render(<FloatingActionButton actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu de ações' }));
    const itens = screen.getAllByRole('menuitem');

    fireEvent.keyDown(window, { key: 'End' });
    expect(document.activeElement).toBe(itens[itens.length - 1]);
    fireEvent.keyDown(window, { key: 'Home' });
    expect(document.activeElement).toBe(itens[0]);
  });

  it('ao fechar com Escape, o foco volta para o gatilho', () => {
    render(<FloatingActionButton actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu de ações' }));

    fireEvent.keyDown(window, { key: 'Escape' });

    // Sem devolver o foco ele cai no <body> e a pessoa recomeca a tabular do topo.
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Abrir menu de ações' }),
    );
  });
});
