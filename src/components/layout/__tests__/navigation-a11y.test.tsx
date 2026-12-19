import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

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
import { useAccessibility, useAnnounce } from '@/hooks/useAccessibility';
import { useAcessibilidadeDeRota } from '@/hooks/useFocoDeRota';

/**
 * Item 646 (UX-115): testes de acessibilidade do menu — foco no titulo, anuncio
 * de troca de tela, item ativo marcado e menus abertos/fechados.
 */

function TelaAnunciada() {
  const { pathname } = useLocation();
  const { announce } = useAnnounce();
  useAccessibility();
  useAcessibilidadeDeRota(pathname, 'Pedidos', announce);
  return <h1 data-titulo-da-rota tabIndex={-1}>Pedidos</h1>;
}

describe('acessibilidade da navegacao (UX-115)', () => {
  it('menu lateral: item ativo marcado com aria-current e categoria alterna aria-expanded', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/orders']}>
        <TooltipProvider>
          <Sidebar />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const ativo = container.querySelector('nav#primary-nav a[aria-current="page"]');
    expect(ativo?.getAttribute('href')).toBe('/orders');

    const gatilhos = Array.from(
      container.querySelectorAll<HTMLButtonElement>('nav#primary-nav button[aria-expanded]'),
    );
    const aberto = gatilhos.find((b) => b.getAttribute('aria-expanded') === 'true');
    expect(aberto).toBeDefined();
    fireEvent.click(aberto!);
    expect(aberto!.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(aberto!);
    expect(aberto!.getAttribute('aria-expanded')).toBe('true');
  });

  it('barra inferior: uma unica rota marcada e o botao Mais anuncia aberto/fechado', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <MobileBottomNav />
      </MemoryRouter>,
    );
    const marcados = container.querySelectorAll('nav[aria-label="Navegação inferior"] a[aria-current="page"]');
    expect(marcados.length).toBe(1);

    const mais = Array.from(container.querySelectorAll<HTMLButtonElement>('nav[aria-label="Navegação inferior"] button')).find((b) =>
      (b.textContent ?? '').includes('Mais'),
    );
    expect(mais?.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(mais!);
    expect(mais?.getAttribute('aria-expanded')).toBe('true');
  });

  it('gaveta mobile: item da rota atual tem aria-current e categorias anunciam estado', () => {
    const { baseElement } = render(
      <MemoryRouter initialEntries={['/orders']}>
        <TooltipProvider>
          <MobileSidebar open onOpenChange={() => {}} />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const nav = baseElement.querySelector('nav[aria-label="Navegação principal (mobile)"]');
    expect(nav?.querySelector('a[aria-current="page"][href="/orders"]')).not.toBeNull();
    const gatilhos = Array.from(nav!.querySelectorAll('button[aria-expanded]'));
    expect(gatilhos.length).toBeGreaterThan(0);
    expect(gatilhos.every((g) => ['true', 'false'].includes(g.getAttribute('aria-expanded') ?? ''))).toBe(true);
  });

  it('troca de rota: foco no h1 e anuncio na regiao aria-live', () => {
    vi.useFakeTimers();
    try {
      render(
        <MemoryRouter initialEntries={['/orders']}>
          <TelaAnunciada />
        </MemoryRouter>,
      );
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
      act(() => vi.advanceTimersByTime(400));
      const regiao = document.getElementById('sr-announcer');
      expect(regiao?.textContent).toBe('Pedidos carregada');
      expect(regiao?.getAttribute('aria-live')).toBe('polite');
    } finally {
      vi.useRealTimers();
    }
  });
});
