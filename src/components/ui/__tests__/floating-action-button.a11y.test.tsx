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
});
