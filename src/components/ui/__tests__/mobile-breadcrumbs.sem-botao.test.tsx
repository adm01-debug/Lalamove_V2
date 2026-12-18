import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MobileBreadcrumbs } from '@/components/ui/smart-breadcrumbs';

describe('ux-049 - trilha mobile mostra secao e titulo, sem botao', () => {
  it('nao tem link de voltar dentro da trilha', () => {
    render(
      <MemoryRouter initialEntries={['/alert-configurations']}>
        <MobileBreadcrumbs />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Navegação' });
    expect(nav.querySelectorAll('a').length).toBe(0);
    expect(nav.textContent).toContain('Configurações de Alertas');
  });

  it('nao usa animacao de entrada', () => {
    render(
      <MemoryRouter initialEntries={['/alert-configurations']}>
        <MobileBreadcrumbs />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Navegação' });
    expect(nav.className).not.toContain('animate-fade-in');
  });
});