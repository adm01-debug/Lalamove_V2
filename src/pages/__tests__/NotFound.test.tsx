import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import NotFound from '@/pages/NotFound';

const renderEm = (rota: string) =>
  render(
    <MemoryRouter initialEntries={[rota]}>
      <NotFound />
    </MemoryRouter>,
  );

describe('NotFound (UX-018)', () => {
  it('esta em pt-BR e mostra o caminho tentado', () => {
    renderEm('/orders/xyz');
    expect(screen.getByText('Página não encontrada')).toBeTruthy();
    expect(screen.getByText('/orders/xyz')).toBeTruthy();
    expect(screen.queryByText(/Page not found/i)).toBeNull();
  });

  it('sugere rotas do mesmo assunto quando o prefixo existe', () => {
    renderEm('/orders/nao-existe');
    const nav = screen.getByRole('navigation', { name: 'Rotas sugeridas' });
    expect(nav.textContent).toContain('Pedidos');
  });

  it('caminho sem assunto cai nas sugestoes padrao', () => {
    renderEm('/rota-inventada');
    const nav = screen.getByRole('navigation', { name: 'Rotas sugeridas' });
    expect(nav.textContent).toContain('Pedidos');
    expect(screen.getByText('Ir para o Dashboard')).toBeTruthy();
  });
});
