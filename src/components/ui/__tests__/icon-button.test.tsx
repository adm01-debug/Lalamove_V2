import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { IconButton } from '../icon-button';

describe('IconButton', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('usa o label como nome acessivel do botao', () => {
    render(<IconButton label="Atualizar pedidos" icon={<span>i</span>} />);
    const botao = screen.getByRole('button', { name: 'Atualizar pedidos' });
    expect(botao.getAttribute('aria-label')).toBe('Atualizar pedidos');
  });

  it('repassa onClick ao botao', async () => {
    let cliques = 0;
    render(<IconButton label="Atualizar" icon={<span>i</span>} onClick={() => { cliques += 1; }} />);
    await act(async () => {
      screen.getByRole('button', { name: 'Atualizar' }).click();
    });
    expect(cliques).toBe(1);
  });

  it('mostra o tooltip com o label ao focar, sem depender de TooltipProvider externo', async () => {
    vi.useFakeTimers();
    render(<IconButton label="Exportar como CSV" icon={<span>i</span>} />);
    const botao = screen.getByRole('button', { name: 'Exportar como CSV' });
    await act(async () => {
      fireEvent.focus(botao);
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('Exportar como CSV');
  });

  it('com tooltip={false} nao monta tooltip', async () => {
    vi.useFakeTimers();
    render(<IconButton label="Fechar" icon={<span>i</span>} tooltip={false} />);
    const botao = screen.getByRole('button', { name: 'Fechar' });
    await act(async () => {
      fireEvent.focus(botao);
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });
});