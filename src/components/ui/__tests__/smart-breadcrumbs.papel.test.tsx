import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

const estado = vi.hoisted(() => ({
  userRoles: [{ role: 'operator', is_active: true, expires_at: null as string | null }],
}));

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: estado.userRoles }),
}));

import SmartBreadcrumbs from '../smart-breadcrumbs';

function abrirMenu() {
  const gatilho = screen.getByRole('button', { name: 'Mais navegação' });
  fireEvent.pointerDown(gatilho, { button: 0, ctrlKey: false });
  fireEvent.click(gatilho);
}

function montar() {
  return render(
    <MemoryRouter initialEntries={['/alert-configurations']}>
      <TooltipProvider>
        <SmartBreadcrumbs />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('item 475: recentes e favoritos respeitam o papel do usuario', () => {
  beforeEach(() => {
    localStorage.setItem(
      'smart-breadcrumbs-recent',
      JSON.stringify([
        { path: '/orders', label: 'Pedidos', visitedAt: new Date(), count: 1 },
        { path: '/approvals', label: 'Aprovações', visitedAt: new Date(), count: 2 },
        { path: '/roles', label: 'Papéis', visitedAt: new Date(), count: 3 },
      ]),
    );
    localStorage.setItem(
      'smart-breadcrumbs-favorites',
      JSON.stringify([
        { path: '/orders', label: 'Pedidos', addedAt: new Date() },
        { path: '/roles', label: 'Papéis', addedAt: new Date() },
      ]),
    );
  });

  it('operator nao ve atalho de rota que exige manager ou admin', () => {
    estado.userRoles = [{ role: 'operator', is_active: true, expires_at: null }];
    montar();
    abrirMenu();

    expect(screen.getAllByText('Pedidos').length).toBeGreaterThan(0);
    expect(screen.queryByText('Papéis')).toBeNull();
    expect(screen.queryByText('Aprovações')).toBeNull();
  });

  it('admin ve todos os atalhos recentes e favoritos', () => {
    estado.userRoles = [{ role: 'admin', is_active: true, expires_at: null }];
    montar();
    abrirMenu();

    expect(screen.getAllByText('Pedidos').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Papéis').length).toBeGreaterThan(0);
  });
});