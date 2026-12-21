import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true, expires_at: null }] }),
}));

import SmartBreadcrumbs, { MobileBreadcrumbs } from '../smart-breadcrumbs';

/**
 * Item 613: o leitor de tela precisa saber qual item da trilha e a pagina atual.
 * Sem `aria-current`, a trilha e so uma lista de textos e links.
 */
describe('trilha de navegacao anuncia a pagina atual (item 613)', () => {
  it('marca so o ultimo item com aria-current="page"', () => {
    render(
      <MemoryRouter initialEntries={['/alert-configurations']}>
        <TooltipProvider>
          <SmartBreadcrumbs showFavorites={false} showRecent={false} showQuickActions={false} />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const atual = document.querySelectorAll('[aria-current="page"]');
    expect(atual).toHaveLength(1);
    expect(atual[0].textContent).toBeTruthy();
    const itens = document.querySelectorAll('nav[aria-label="Navegação estrutural"] ol > li');
    expect(itens[itens.length - 1].getAttribute('aria-current')).toBe('page');
    if (itens.length > 1) expect(itens[0].getAttribute('aria-current')).toBeNull();
  });

  it('versao compacta tambem nomeia a trilha e marca o item atual', () => {
    render(
      <MemoryRouter initialEntries={['/alert-configurations']}>
        <TooltipProvider>
          <SmartBreadcrumbs compact showFavorites={false} showRecent={false} showQuickActions={false} />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const nav = document.querySelector('nav[aria-label="Navegação estrutural"]');
    expect(nav).not.toBeNull();
    expect(nav?.querySelector('[aria-current="page"]')).not.toBeNull();
  });

  it('versao mobile marca o texto da tela atual', () => {
    render(
      <MemoryRouter initialEntries={['/alert-configurations']}>
        <TooltipProvider>
          <MobileBreadcrumbs />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const atual = document.querySelector('nav[aria-label="Navegação"] [aria-current="page"]');
    expect(atual).not.toBeNull();
    expect(atual?.textContent).toBeTruthy();
  });
});
