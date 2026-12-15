import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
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

const marcar = (container: HTMLElement) => container.querySelectorAll('nav button[aria-current="page"]');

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