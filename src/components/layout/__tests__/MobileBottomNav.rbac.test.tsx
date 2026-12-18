import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

let roles: string[] = ['viewer'];

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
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

const renderNav = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <MobileBottomNav />
    </MemoryRouter>,
  );

describe('MobileBottomNav — RBAC (etapa 258)', () => {
  it('viewer não vê Aprovações, Pedidos nem atalhos restritos', async () => {
    roles = ['viewer'];
    renderNav();
    expect(screen.queryByText('Aprovações')).toBeNull();
    expect(screen.queryByText('Pedidos')).toBeNull();

    fireEvent.click(screen.getByText('Mais'));
    expect(await screen.findByText('Buscar em tudo')).toBeTruthy();
    for (const restrito of ['Webhooks', 'Regras de Risco', 'Config. Alertas', 'Incidentes', 'Avaliações', 'Motoristas']) {
      expect(screen.queryByText(restrito), restrito).toBeNull();
    }
    expect(screen.queryByText('Mapa ao Vivo')).toBeTruthy();
  });

  it('viewer nao recebe Configuracoes no menu Mais (item 864)', async () => {
    roles = ['viewer'];
    renderNav();
    fireEvent.click(screen.getByText('Mais'));
    expect(await screen.findByText('Buscar em tudo')).toBeTruthy();
    // a rota /settings exige manager; mostrar no menu levava o viewer para "nao autorizado"
    expect(screen.queryByText('Configurações')).toBeNull();
  });

  it('manager vê Aprovações e os itens de gestão', async () => {
    roles = ['manager'];
    renderNav();
    expect(screen.getByText('Aprovações')).toBeTruthy();
    expect(screen.getByText('Pedidos')).toBeTruthy();

    fireEvent.click(screen.getByText('Mais'));
    expect(await screen.findByText('Webhooks')).toBeTruthy();
    expect(screen.getByText('Regras de Risco')).toBeTruthy();
    expect(screen.getByText('Motoristas')).toBeTruthy();
    expect(screen.getByText('Configurações')).toBeTruthy();
  });
});