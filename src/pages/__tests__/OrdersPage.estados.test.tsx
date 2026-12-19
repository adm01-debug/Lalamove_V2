import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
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

function renderizar(entrada = '/orders') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entrada]}>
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

/**
 * Item 572 (B-XXX): `?page=999` ia direto para o range da consulta e a tela
 * mostrava lista vazia. Agora a pagina volta para a ultima existente.
 */
describe('OrdersPage — pagina da URL acima do total (item 572)', () => {
  beforeEach(() => useRecentOrdersMock.mockReset());

  it('remove ?page da URL quando so existe uma pagina', async () => {
    useRecentOrdersMock.mockReturnValue({
      data: { orders: [], totalCount: 3, page: 999, pageSize: 20, totalPages: 1 },
      isLoading: false,
      error: null,
      isFetching: false,
    });
    renderizar('/orders?page=999');
    await waitFor(() => expect(useRecentOrdersMock.mock.calls.at(-1)?.[0]).toBe(1));
  });

  it('corrige a URL para a ultima pagina quando a consulta volta vazia', async () => {
    useRecentOrdersMock.mockReturnValue({
      data: { orders: [], totalCount: 45, page: 999, pageSize: 20, totalPages: 3 },
      isLoading: false,
      error: null,
      isFetching: false,
    });
    renderizar('/orders?page=999');
    // O efeito reescreve `page=3` na URL; a nova renderizacao consulta a pagina 3.
    await screen.findByText(/Nenhum pedido encontrado/);
    expect(useRecentOrdersMock.mock.calls.at(-1)?.[0]).toBe(3);
  });

  it('lista vazia (totalPages 0) nao reescreve a URL com os filtros atuais', async () => {
    // Com `totalPages: 0` a pagina 1 parecia "acima do total" e o efeito fazia
    // um replace com os params capturados na renderizacao; depois de um Voltar
    // do navegador isso restaurava o parametro que tinha acabado de sair
    // (ex.: `?novo=1` reabria o wizard).
    useRecentOrdersMock.mockReturnValue({
      data: { orders: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 0 },
      isLoading: false,
      error: null,
      isFetching: false,
    });
    const chaves: string[] = [];
    function SondaLocalizacao() {
      const loc = useLocation();
      chaves.push(`${loc.key}:${loc.search}`);
      return null;
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/orders?status=ON_GOING']}>
          <OrdersPage />
          <SondaLocalizacao />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByText(/Nenhum pedido encontrado/);
    await new Promise((r) => setTimeout(r, 50));
    expect(new Set(chaves.map((c) => c.split(':')[0])).size).toBe(1);
    expect(chaves.at(-1)).toMatch(/:.*status=ON_GOING/);
  });
});
