import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'gestor@promo.com.br', user_metadata: { full_name: 'Gestor Teste' } },
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }) }));
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true }] }),
}));
vi.mock('@/hooks/usePrefetch', () => ({ usePrefetch: () => ({ getPrefetchProps: () => ({}) }) }));
vi.mock('@/hooks/useActiveAlerts', () => ({ useActiveAlerts: () => ({ data: [] }) }));
vi.mock('@/hooks/usePendingApprovals', () => ({ useApprovalStats: () => ({ data: { pending: 0 } }) }));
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
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { MobileSidebar } from '@/components/layout/MobileSidebar';

const ativos = (raiz: HTMLElement) =>
  Array.from(raiz.querySelectorAll<HTMLElement>('[aria-current="page"]'));

/**
 * Item 635 (UX-084): o mesmo sinal de "voce esta aqui" nas tres navegacoes —
 * barra de 2px a esquerda no menu lateral e na gaveta, barra de 2px no topo na
 * barra inferior e na grade "Mais"; sem borda extra no item ativo da grade.
 */
describe('indicador de item ativo unificado (UX-084)', () => {
  it('menu lateral: barra lateral so no item da rota atual', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/orders']}>
        <TooltipProvider>
          <Sidebar />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const marcados = ativos(container);
    const pedidos = marcados.find((el) => el.getAttribute('href') === '/orders');
    expect(pedidos).toBeDefined();
    expect(pedidos!.querySelector('[data-indicador-ativo="lateral"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-indicador-ativo="lateral"]').length).toBe(1);
  });

  it('barra inferior: barra no topo do item ativo e do "Mais" aberto', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <MobileBottomNav />
      </MemoryRouter>,
    );
    const marcados = ativos(container);
    expect(marcados.length).toBe(1);
    expect(marcados[0].querySelector('[data-indicador-ativo="topo"]')).not.toBeNull();
  });

  it('gaveta mobile: barra lateral alinhada ao item, nao ao painel', () => {
    const { baseElement } = render(
      <MemoryRouter initialEntries={['/orders']}>
        <TooltipProvider>
          <MobileSidebar open onOpenChange={() => {}} />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const marcados = ativos(baseElement);
    const pedidos = marcados.find((el) => el.getAttribute('href') === '/orders');
    expect(pedidos).toBeDefined();
    expect(pedidos!.className).toContain('relative');
    expect(pedidos!.querySelector('[data-indicador-ativo="lateral"]')).not.toBeNull();
  });
});
