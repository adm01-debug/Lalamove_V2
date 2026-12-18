import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ mode: 'light', setMode: vi.fn(), isDark: false }),
}));
vi.mock('@/components/ui/back-button', () => ({ BackButton: () => null }));
vi.mock('@/components/ui/language-selector', () => ({ LanguageSelector: () => null }));
vi.mock('@/components/ui/smart-breadcrumbs', () => ({
  SmartBreadcrumbs: () => <div data-testid="trilha" />,
  MobileBreadcrumbs: () => <div data-testid="trilha-mobile" />,
}));
vi.mock('../HeaderSearch', () => ({ HeaderSearch: () => null }));
vi.mock('../HeaderNotifications', () => ({ HeaderNotifications: () => null }));
vi.mock('../HeaderUser', () => ({ HeaderUser: () => null }));

import { Header } from '../Header';

describe('Header — ruido da faixa superior (UX-089)', () => {
  it('nao renderiza o icone decorativo ao lado do titulo', () => {
    const { container } = render(
      <MemoryRouter>
        <Header title="Pedidos" />
      </MemoryRouter>,
    );
    expect(container.querySelector('.lucide-sparkles')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Pedidos');
  });

  it('mantem poucos alvos de clique que nao navegam', () => {
    render(
      <MemoryRouter>
        <Header title="Pedidos" />
      </MemoryRouter>,
    );
    // menu/tema/busca/sino/usuario tem no maximo 1 botao cada no cabecalho
    expect(screen.getAllByRole('button').length).toBeLessThanOrEqual(3);
  });
});
