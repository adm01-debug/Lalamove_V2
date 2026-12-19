import { describe, expect, it, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true }] }),
}));
vi.mock('@/hooks/useSidebarCounts', () => ({
  useSidebarCounts: () => ({ unreadAlerts: 0, pendingApprovals: 0, openIncidents: 0, refetchCounts: vi.fn() }),
}));
vi.mock('@/hooks/useRealtimeSubscriptions', () => ({ useSidebarCountsRealtime: () => {}, useOrdersRealtime: () => {} }));

import { MobileSidebar } from '@/components/layout/MobileSidebar';

function montar() {
  render(
    <MemoryRouter initialEntries={['/orders']}>
      <MobileSidebar open onOpenChange={() => {}} />
    </MemoryRouter>,
  );
  const nav = document.querySelector('nav[aria-label="Navegação principal (mobile)"]');
  if (!nav) throw new Error('nav da gaveta nao renderizou');
  return nav as HTMLElement;
}

const focaveis = (nav: HTMLElement) =>
  Array.from(nav.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'));

describe('UX-114 — teclado na gaveta mobile', () => {
  it('seta para baixo leva do primeiro ao segundo item focável', () => {
    const nav = montar();
    const itens = focaveis(nav);
    expect(itens.length).toBeGreaterThan(2);
    itens[0].focus();
    fireEvent.keyDown(itens[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(itens[1]);
  });

  it('seta para cima volta do segundo para o primeiro', () => {
    const nav = montar();
    const itens = focaveis(nav);
    itens[1].focus();
    fireEvent.keyDown(itens[1], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(itens[0]);
  });

  it('End vai para o último item e Home volta para o primeiro', () => {
    const nav = montar();
    const itens = focaveis(nav);
    itens[0].focus();
    fireEvent.keyDown(itens[0], { key: 'End' });
    expect(document.activeElement).toBe(itens[itens.length - 1]);
    fireEvent.keyDown(itens[itens.length - 1], { key: 'Home' });
    expect(document.activeElement).toBe(itens[0]);
  });

  it('outras teclas não mexem no foco', () => {
    const nav = montar();
    const itens = focaveis(nav);
    itens[0].focus();
    fireEvent.keyDown(itens[0], { key: 'a' });
    expect(document.activeElement).toBe(itens[0]);
  });
});
