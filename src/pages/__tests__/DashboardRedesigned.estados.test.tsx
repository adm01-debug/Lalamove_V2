import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * Etapa 184: o painel mostra esqueleto enquanto carrega e, quando UMA das
 * consultas falha, avisa quais areas ficaram sem dado em vez de exibir cartao
 * zerado como se fosse numero real.
 */
const hooks = {
  stats: vi.fn(),
  orders: vi.fn(),
  approvals: vi.fn(),
  alerts: vi.fn(),
};

vi.mock('@/hooks/useDashboardStats', () => ({ useDashboardStats: () => hooks.stats() }));
vi.mock('@/hooks/useRecentOrders', async () => {
  const real = await vi.importActual<Record<string, unknown>>('@/hooks/useRecentOrders');
  return { ...real, useRecentOrders: () => hooks.orders() };
});
vi.mock('@/hooks/usePendingApprovals', async () => {
  const real = await vi.importActual<Record<string, unknown>>('@/hooks/usePendingApprovals');
  return { ...real, usePendingApprovals: () => hooks.approvals() };
});
vi.mock('@/hooks/useActiveAlerts', async () => {
  const real = await vi.importActual<Record<string, unknown>>('@/hooks/useActiveAlerts');
  return {
    ...real,
    useActiveAlerts: () => hooks.alerts(),
    useAlertActions: () => ({ dismissMutation: { mutate: vi.fn(), isPending: false } }),
  };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'a@b.c' }, role: 'ADMIN' }) }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/hooks/useAccessibility', () => ({ useAnnounce: () => vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), channel: vi.fn(), removeChannel: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { info: vi.fn(), success: vi.fn(), error: vi.fn() }) }));
vi.mock('@/components/dashboard/DashboardSkeleton', () => ({
  DashboardSkeleton: () => <div data-testid="dashboard-skeleton" />,
}));

// Etapa 184: os painéis pesados são carregados por lazyWithRetry; aqui eles não
// interessam (o alvo é o aviso de falha parcial), então entram como stub.
vi.mock('@/lib/lazyWithRetry', () => ({
  lazyWithRetry: () => () => <div data-testid="lazy-stub" />,
}));

import { DashboardRedesigned } from '../DashboardRedesigned';

function ok(data: unknown) {
  return { data, isLoading: false, isError: false, refetch: vi.fn() };
}
function carregando() {
  return { data: undefined, isLoading: true, isError: false, refetch: vi.fn() };
}

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
        <DashboardRedesigned />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('DashboardRedesigned — estados de carga (etapa 184)', () => {
  beforeEach(() => Object.values(hooks).forEach((h) => h.mockReset()));

  it('mostra o esqueleto enquanto qualquer consulta carrega', () => {
    Object.values(hooks).forEach((h) => h.mockReturnValue(carregando()));
    renderizar();
    expect(screen.getByTestId('dashboard-skeleton')).toBeTruthy();
  });

  it('avisa qual area ficou sem dado quando uma consulta falha', () => {
    hooks.stats.mockReturnValue(ok({ totalOrders: 10, activeDeliveries: 2, errors: [] }));
    hooks.orders.mockReturnValue(ok({ orders: [], totalCount: 0, totalPages: 0 }));
    hooks.approvals.mockReturnValue(ok({ approvals: [], totalCount: 0, totalPages: 0 }));
    hooks.alerts.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: vi.fn() });
    renderizar();
    const banner = screen.getByRole('alert');
    expect(banner.textContent).toMatch(/alerta/i);
    expect(banner.textContent).toMatch(/Não foi possível carregar/i);
  });

  it('nao mostra esqueleto nem aviso quando todas as consultas vem vazias', () => {
    hooks.stats.mockReturnValue(ok({ totalOrders: 0, activeDeliveries: 0, errors: [] }));
    hooks.orders.mockReturnValue(ok({ orders: [], totalCount: 0, totalPages: 0 }));
    hooks.approvals.mockReturnValue(ok({ approvals: [], totalCount: 0, totalPages: 0 }));
    hooks.alerts.mockReturnValue(ok([]));
    renderizar();

    expect(screen.queryByTestId('dashboard-skeleton')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('region', { name: 'Dashboard principal' })).toBeTruthy();
    expect(screen.getByText('Atividade Recente')).toBeTruthy();
  });

  it('lista todas as areas afetadas quando todas as listas falham', () => {
    const falha = () => ({ data: undefined, isLoading: false, isError: true, refetch: vi.fn() });
    hooks.stats.mockReturnValue(ok({ totalOrders: 0, activeDeliveries: 0, errors: [] }));
    hooks.orders.mockReturnValue(falha());
    hooks.approvals.mockReturnValue(falha());
    hooks.alerts.mockReturnValue(falha());
    renderizar();

    expect(screen.queryByTestId('dashboard-skeleton')).toBeNull();
    const banner = screen.getByRole('alert');
    expect(banner.textContent).toContain('pedidos recentes');
    expect(banner.textContent).toContain('aprovações pendentes');
    expect(banner.textContent).toContain('alertas ativos');
  });
});
