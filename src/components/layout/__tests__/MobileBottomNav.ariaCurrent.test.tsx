import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'manager', is_active: true, expires_at: null }] }),
}));
vi.mock('@/hooks/useActiveAlerts', () => ({ useActiveAlerts: () => ({ data: [] }) }));
vi.mock('@/hooks/usePendingApprovals', () => ({
  useApprovalStats: () => ({ data: { pending: 0 } }),
}));
vi.mock('@/hooks/usePrefetch', () => ({ usePrefetch: () => ({ getPrefetchProps: () => ({}) }) }));

import { MobileBottomNav } from '@/components/layout/MobileBottomNav';

const marcar = (container: HTMLElement) =>
  container.querySelectorAll('nav a[aria-current="page"], nav button[aria-current="page"]');

describe('ux-055 - a barra inferior declara aria-current', () => {
  it('a rota atual e a unica marcada', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <MobileBottomNav />
      </MemoryRouter>,
    );
    const marcados = marcar(container);
    expect(marcados.length).toBe(1);
    expect(marcados[0].textContent ?? '').toContain('Home');
  });

  // Item 492: aba de navegacao abre em nova aba com Ctrl/clique e o leitor
  // anuncia "link"; "#more"/"#back" nao navegam e continuam botoes.
  it('abas de navegacao sao links e as acoes do drawer continuam botoes', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <MobileBottomNav />
      </MemoryRouter>,
    );
    const pedidos = container.querySelector('nav a[href="/orders"]');
    expect(pedidos).not.toBeNull();
    expect(pedidos?.textContent ?? '').toContain('Pedidos');
    // "#more" abre o drawer; "#back" (Home sem rota publica) volta no historico.
    expect(container.querySelector('nav a[href="#more"]')).toBeNull();
    // "#more" abre o drawer, "#back" (nao-raiz) volta no historico: ambos seguem
    // sendo botoes, sem href de destino.
    const acoesDoMenu = Array.from(container.querySelectorAll('nav button'));
    expect(acoesDoMenu.length).toBe(1);
    expect(acoesDoMenu[0].textContent ?? '').toContain('Mais');
    expect(container.querySelector('nav a[href="/"]')).not.toBeNull();
  });

  it('em outra rota a marca acompanha', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/orders']}>
        <MobileBottomNav />
      </MemoryRouter>,
    );
    const marcados = marcar(container);
    expect(marcados.length).toBe(1);
    expect(marcados[0].textContent ?? '').toContain('Pedidos');
  });
});
// UX-114: os atalhos do menu "Mais" tambem sao links reais (abrem em nova aba).
describe('ux-114 - atalhos do menu Mais sao links', () => {
  it('o drawer expoe atalhos como <a href> e nao como botao', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <MobileBottomNav />
      </MemoryRouter>,
    );
    const mais = Array.from(document.querySelectorAll('nav button')).find((b) =>
      (b.textContent ?? '').includes('Mais'),
    );
    expect(mais).toBeTruthy();
    fireEvent.click(mais as HTMLElement);
    const drawer = document.querySelector('[role="dialog"]');
    expect(drawer).not.toBeNull();
    const atalhos = Array.from(drawer!.querySelectorAll('a[href^="/"]'));
    expect(atalhos.length).toBeGreaterThan(0);
    expect(drawer!.querySelectorAll('button[aria-current="page"]').length).toBe(0);
  });
});
