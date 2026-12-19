import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const permissoes = {
  userRoles: [{ role: 'admin', is_active: true }],
};

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'gestor@promo.com.br', user_metadata: { full_name: 'Gestor Teste' } },
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }) }));
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => permissoes,
}));
vi.mock('@/hooks/usePrefetch', () => ({ usePrefetch: () => ({ getPrefetchProps: () => ({}) }) }));
vi.mock('@/hooks/useSidebarCounts', () => ({
  useSidebarCounts: () => ({
    unreadAlerts: 0,
    pendingApprovals: 0,
    openIncidents: 0,
    refetchCounts: vi.fn(),
  }),
}));
vi.mock('@/hooks/useRealtimeSubscriptions', () => ({ useSidebarCountsRealtime: () => {}, useOrdersRealtime: () => {} }));

import { TooltipProvider } from '@/components/ui/tooltip';
import { Sidebar } from '@/components/layout/Sidebar';
import { buildVisibleCategories } from '@/components/layout/sidebar-config';

function montar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>
        <Sidebar />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('Sidebar — navegação pela fonte única (UX-191)', () => {
  beforeEach(() => {
    permissoes.userRoles = [{ role: 'admin', is_active: true }];
  });

  it('cada categoria visível abre e mostra os mesmos links do sidebar-config', () => {
    const { container } = montar('/');
    const categorias = buildVisibleCategories('admin');
    for (const categoria of categorias) {
      const gatilho = screen.getByRole('button', { name: new RegExp(categoria.label) });
      if (gatilho.getAttribute('aria-expanded') !== 'true') fireEvent.click(gatilho);
      for (const item of categoria.items) {
        expect(
          container.querySelector(`#primary-nav a[href="${item.path}"]`),
          `${categoria.label} > ${item.label} (${item.path})`,
        ).not.toBeNull();
      }
    }
  });

  it('só o item da página atual recebe aria-current=page', () => {
    const { container } = montar('/orders');
    const atual = container.querySelectorAll('#primary-nav a[aria-current="page"]');
    expect(atual.length).toBe(1);
    expect(atual[0].getAttribute('href')).toBe('/orders');
    expect(
      container.querySelector('#primary-nav a[href="/drivers"]')?.getAttribute('aria-current'),
    ).toBeNull();
  });

  it('operador não vê itens restritos a gestor ou admin', () => {
    permissoes.userRoles = [{ role: 'operator', is_active: true }];
    const { container } = montar('/');
    const visiveis = buildVisibleCategories('operator').flatMap((c) => c.items.map((i) => i.path));
    expect(visiveis).not.toContain('/approvals');
    expect(visiveis).not.toContain('/alert-configurations');
    for (const path of ['/approvals', '/alert-configurations', '/roles']) {
      expect(container.querySelector(`#primary-nav a[href="${path}"]`)).toBeNull();
    }
    expect(container.querySelector('#primary-nav a[href="/orders"]')).not.toBeNull();
  });
});
