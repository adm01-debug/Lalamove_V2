import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * Etapa 184: a lista de pedidos precisa mostrar loading, erro e vazio sem cair
 * numa tela em branco. Antes desta spec, um erro na consulta so aparecia em
 * producao quando alguem abria a pagina com o banco fora.
 */
const useRecentOrdersMock = vi.fn();

vi.mock('@/hooks/useRecentOrders', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useRecentOrders')>(
    '@/hooks/useRecentOrders',
  );
  return { ...real, useRecentOrders: (...a: unknown[]) => useRecentOrdersMock(...a) };
});

vi.mock('@/hooks/useOrderStats', () => ({
  useOrderStats: () => ({
    data: { total: 0, inProgress: 0, completed: 0, cancelled: 0 },
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), channel: vi.fn(), removeChannel: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { info: vi.fn(), success: vi.fn(), error: vi.fn() }) }));

vi.mock('@/components/orders/FetchOrderDialog', () => ({ FetchOrderDialog: () => null }));
vi.mock('@/components/orders/ImportCSVDialog', () => ({ ImportCSVDialog: () => null }));

import { OrdersPage } from '../OrdersPage';

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/orders']}>
        <OrdersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('OrdersPage — estados de carga (etapa 184)', () => {
  beforeEach(() => useRecentOrdersMock.mockReset());

  it('mostra o esqueleto enquanto carrega', () => {
    useRecentOrdersMock.mockReturnValue({ data: undefined, isLoading: true, error: null, isFetching: true });
    const { container } = renderizar();
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });

  it('mostra "Erro ao Carregar" com botao de tentar de novo quando a consulta falha', () => {
    useRecentOrdersMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('PGRST301'),
      isFetching: false,
    });
    renderizar();
    expect(screen.getByText('Erro ao Carregar')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tentar Novamente/i })).toBeTruthy();
  });

  it('mostra o estado vazio quando nao ha pedido', () => {
    useRecentOrdersMock.mockReturnValue({
      data: { orders: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 0 },
      isLoading: false,
      error: null,
      isFetching: false,
    });
    renderizar();
    expect(screen.getByText('Nenhum pedido encontrado')).toBeTruthy();
  });
});
