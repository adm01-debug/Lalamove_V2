import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PageHeader } from '../PageHeader';

describe('PageHeader', () => {
  it('mostra um unico h1 com o titulo e a descricao', () => {
    render(<PageHeader titulo="Provedores de mapa" descricao="A troca vale imediatamente." />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Provedores de mapa');
    expect(screen.getByText('A troca vale imediatamente.')).toBeTruthy();
  });

  it('o botao de voltar chama quem decide a saida (guarda de dado nao salvo)', async () => {
    const onVoltar = vi.fn();
    render(<PageHeader titulo="Provedores" voltarRotulo="Configuracoes" onVoltar={onVoltar} />);
    await userEvent.click(screen.getByRole('button', { name: /Configuracoes/ }));
    expect(onVoltar).toHaveBeenCalledTimes(1);
  });

  it('sem onVoltar nao inventa botao de voltar', () => {
    render(<PageHeader titulo="Provedores" voltarRotulo="Configuracoes" />);
    expect(screen.queryByRole('button', { name: /Configuracoes/ })).toBeNull();
  });

  it('renderiza aviso e acoes', () => {
    render(
      <PageHeader
        titulo="Provedores"
        aviso={<p>Modo leitura</p>}
        acoes={<button type="button">Salvar</button>}
      />,
    );
    expect(screen.getByText('Modo leitura')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeTruthy();
  });
});
