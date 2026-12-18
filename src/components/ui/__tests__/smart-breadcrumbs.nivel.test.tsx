import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true, expires_at: null }] }),
}));

import SmartBreadcrumbs, { MobileBreadcrumbs } from '../smart-breadcrumbs';

function montar(rota: string, conteudo: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>{conteudo}</TooltipProvider>
    </MemoryRouter>,
  );
}

describe('item 614 (UX-043): breadcrumb some em telas de 1º nível', () => {
  it('nao mostra trilha em /orders nem na versao compacta', () => {
    montar('/orders', <SmartBreadcrumbs />);
    expect(screen.queryByRole('navigation', { name: 'Navegação estrutural' })).toBeNull();
  });

  it('nao mostra trilha mobile em /orders', () => {
    montar('/orders', <MobileBreadcrumbs />);
    expect(screen.queryByRole('navigation', { name: 'Navegação' })).toBeNull();
  });

  it('mostra a trilha quando a tela tem tela-pai (/alert-configurations)', () => {
    montar('/alert-configurations', <SmartBreadcrumbs />);
    const nav = screen.getByRole('navigation', { name: 'Navegação estrutural' });
    expect(nav).toBeTruthy();
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toContain('Configurações de Alertas');
  });

  it('mostra a trilha mobile quando a tela tem tela-pai', () => {
    montar('/alert-configurations', <MobileBreadcrumbs />);
    expect(screen.getByRole('navigation', { name: 'Navegação' })).toBeTruthy();
  });
});
