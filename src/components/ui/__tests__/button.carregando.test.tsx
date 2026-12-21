import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from '@/components/ui/button';

// UX-093: o botao precisa anunciar para o leitor de tela que a acao esta em
// andamento (aria-busy) e nao aceitar clique duplo enquanto roda.
describe('UX-093 — estado carregando do botao', () => {
  it('liga aria-busy e bloqueia o clique enquanto carrega', () => {
    render(<Button carregando>Salvar</Button>);
    const botao = screen.getByRole('button', { name: /Salvar/ });
    expect(botao.getAttribute('aria-busy')).toBe('true');
    expect((botao as HTMLButtonElement).disabled).toBe(true);
  });

  it('mostra o indicador girando e esconde do leitor de tela', () => {
    const { container } = render(<Button carregando>Salvar</Button>);
    const icone = container.querySelector('svg');
    expect(icone?.className.baseVal ?? icone?.getAttribute('class')).toContain('animate-spin');
    expect(icone?.getAttribute('aria-hidden')).toBe('true');
  });

  it('sem carregando o botao segue normal', () => {
    render(<Button>Salvar</Button>);
    const botao = screen.getByRole('button', { name: 'Salvar' });
    expect(botao.hasAttribute('aria-busy')).toBe(false);
    expect((botao as HTMLButtonElement).disabled).toBe(false);
  });
});
