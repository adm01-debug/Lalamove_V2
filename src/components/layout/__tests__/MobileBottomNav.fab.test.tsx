import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const roles: string[] = ['manager'];

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    usePermissions: undefined,
    userRoles: roles.map((role) => ({ role, is_active: true, expires_at: null })),
  }),
}));
vi.mock('@/hooks/useActiveAlerts', () => ({ useActiveAlerts: () => ({ data: [] }) }));
vi.mock('@/hooks/usePendingApprovals', () => ({
  useApprovalStats: () => ({ data: { pending: 0 } }),
}));
vi.mock('@/hooks/usePrefetch', () => ({
  usePrefetch: () => ({ getPrefetchProps: () => ({}) }),
}));

import { MobileBottomNav } from '@/components/layout/MobileBottomNav';

const renderEm = (rota: string) =>
  render(
    <MemoryRouter initialEntries={[rota]}>
      <MobileBottomNav />
    </MemoryRouter>,
  );

describe('MobileBottomNav — FAB contextual (etapa 82 / UX-105)', () => {
  it('em /orders o FAB executa a acao primaria da tela', () => {
    renderEm('/orders');
    const fab = screen.getByRole('button', { name: 'Novo pedido' });
    const ouvinte = vi.fn();
    document.addEventListener('lalamove:novo-pedido', ouvinte);
    fireEvent.click(fab);
    document.removeEventListener('lalamove:novo-pedido', ouvinte);
    expect(ouvinte).toHaveBeenCalledTimes(1);
  });

  it('rota sem acao primaria nao renderiza FAB', () => {
    renderEm('/metrics');
    expect(screen.queryByRole('button', { name: 'Novo pedido' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mapa ao vivo' })).toBeNull();
  });

  it('o FAB vem depois da navegacao no DOM (ordem de tabulacao)', () => {
    const { container } = renderEm('/orders');
    const fab = screen.getByRole('button', { name: 'Novo pedido' });
    const nav = container.querySelector('nav');
    expect(nav).not.toBeNull();
    const posicao = nav!.compareDocumentPosition(fab);
    expect(posicao & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
