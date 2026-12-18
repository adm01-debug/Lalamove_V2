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
describe('gaveta Mais derivada do sidebar-config (item 138)', () => {
  it('traz todas as telas do menu com rotulo, icone e papel da fonte unica', async () => {
    const { menuCategories } = await import('@/components/layout/sidebar-config');
    const { moreMenuItems } = await import('@/components/layout/MobileBottomNav');
    const doMenu = menuCategories.flatMap((c) => c.items.map((i) => i.path));
    expect(moreMenuItems.map((i) => i.path)).toEqual(doMenu);

    roles = ['manager'];
    renderNav();
    fireEvent.click(screen.getByText('Mais'));
    // Telas que a lista manual escondia no celular.
    expect(await screen.findByText('Operações Lalamove')).toBeTruthy();
    expect(screen.getByText('Contatos')).toBeTruthy();
    expect(screen.getByText('Config. Alertas')).toBeTruthy();
  });

  it('viewer nao recebe na gaveta tela que exige papel maior', async () => {
    roles = ['viewer'];
    renderNav();
    fireEvent.click(screen.getByText('Mais'));
    expect(await screen.findByText('Mapa ao Vivo')).toBeTruthy();
    for (const restrito of ['Operações Lalamove', 'Contatos', 'Config. Alertas', 'Webhooks']) {
      expect(screen.queryByText(restrito), restrito).toBeNull();
    }
  });
});
