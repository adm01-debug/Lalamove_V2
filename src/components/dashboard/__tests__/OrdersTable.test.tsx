import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactElement } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OrdersTable } from '../OrdersTable';
import type { Order, OrderStatus, VehicleType } from '@/types';

// A tabela consulta os alertas abertos do Guardian em `alerts`.
const respostas = { alerts: [] as Array<{ order_id: string; type: string }>, erro: null as null | Error };

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const encadeavel: Record<string, unknown> = {};
      const devolve = async () => respostas.erro
        ? { data: null, error: respostas.erro }
        : { data: respostas.alerts, error: null };
      for (const m of ['select', 'in', 'eq', 'limit', 'order']) {
        encadeavel[m] = () => encadeavel;
      }
      encadeavel.then = (res: (v: unknown) => unknown) => devolve().then(res);
      return encadeavel;
    },
  },
}));

function renderizar(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  respostas.alerts = [];
  respostas.erro = null;
});

// useIsMobile usa matchMedia, que o jsdom nao implementa.
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: vi.fn(),
  removeListener: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
}));

function pedido(over: Partial<Order> & { status: OrderStatus; vehicleType: string }): Order {
  const base: Order = {
    id: 'o1',
    lalamoveId: 'LM-1',
    status: 'PENDING',
    pickupAddress: 'Rua A, 1',
    deliveryAddress: 'Rua B, 2',
    customerName: 'Cliente',
    customerPhone: '11999999999',
    scheduledAt: new Date('2026-01-01T10:00:00Z'),
    vehicleType: 'MOTORCYCLE',
    totalCost: 10,
    currency: 'BRL',
    tags: [],
    createdAt: new Date('2026-01-01T09:00:00Z'),
    updatedAt: new Date('2026-01-01T09:00:00Z'),
  };
  return { ...base, ...over } as unknown as Order;
}

describe('OrdersTable - rotulo de status', () => {
  // Estes tres status existiam no tipo e na pagina de Pedidos, mas caíam no
  // fallback e apareciam em ingles no dashboard.
  it.each([
    ['QUOTED', 'Cotado'],
    ['ASSIGNING_DRIVER', 'Atribuindo Motorista'],
    ['DELIVERING', 'Entregando'],
  ] as [OrderStatus, string][])('mostra "%s" em portugues (%s)', (status, rotulo) => {
    renderizar(<OrdersTable orders={[pedido({ status, vehicleType: 'CAR' })]} />);
    expect(screen.getAllByText(rotulo).length).toBeGreaterThan(0);
    expect(screen.queryByText(status)).toBeNull();
  });

  it('mantem os rotulos que ja existiam', () => {
    renderizar(<OrdersTable orders={[pedido({ status: 'MATCHED', vehicleType: 'CAR' })]} />);
    expect(screen.getAllByText('Atribuído').length).toBeGreaterThan(0);
  });
});

describe('OrdersTable - icone do veiculo', () => {
  it.each([
    ['MPV', '🚙'],
    ['UV_FIORINO', '🚚'],
    ['TRUCK330', '🚛'],
  ] as [string, string][])('mostra o icone de %s', (vehicleType: string, icone: string) => {
    const { container } = renderizar(
      <OrdersTable orders={[pedido({ status: 'ON_GOING', vehicleType: vehicleType as VehicleType })]} />,
    );
    expect(container.textContent).toContain(icone);
  });

  it('nao deixa a celula do veiculo vazia para um tipo desconhecido', () => {
    const o = pedido({ status: 'ON_GOING', vehicleType: 'CAR' });
    o.vehicleType = 'DRONE' as VehicleType;
    const { container } = renderizar(<OrdersTable orders={[o]} />);
    expect(container.textContent).toContain('📦');
  });
});

describe('OrdersTable - alerta do Guardian (etapa 125)', () => {
  const emTransito = (over: Partial<Order> = {}) =>
    pedido({ status: 'ON_GOING', vehicleType: 'CAR', ...over });

  it('tolerancia alta cadastrada no pedido nao vira "Motorista Parado"', async () => {
    renderizar(<OrdersTable orders={[emTransito({ stalled_threshold_minutes: 40 })]} />);
    await waitFor(() => expect(screen.getAllByText('Em Trânsito').length).toBeGreaterThan(0));
    expect(screen.queryByText('Motorista Parado')).toBeNull();
  });

  it('tolerancia de desvio alta tambem nao vira "Desvio de Rota"', async () => {
    renderizar(<OrdersTable orders={[emTransito({ route_deviation_threshold_minutes: 30 })]} />);
    await waitFor(() => expect(screen.getAllByText('Em Trânsito').length).toBeGreaterThan(0));
    expect(screen.queryByText('Desvio de Rota')).toBeNull();
  });

  it('alerta aberto do Guardian mostra "Desvio de Rota" mesmo com tolerancia folgada', async () => {
    respostas.alerts = [{ order_id: 'o1', type: 'ROUTE_DEVIATION' }];
    renderizar(<OrdersTable orders={[emTransito({ route_deviation_threshold_minutes: 30 })]} />);
    await waitFor(() => expect(screen.getAllByText('Desvio de Rota').length).toBeGreaterThan(0));
  });

  it('motivo parado tem precedencia sobre desvio quando os dois estao abertos', async () => {
    respostas.alerts = [
      { order_id: 'o1', type: 'ROUTE_DEVIATION' },
      { order_id: 'o1', type: 'DRIVER_STOPPED' },
    ];
    renderizar(<OrdersTable orders={[emTransito()]} />);
    await waitFor(() => expect(screen.getAllByText('Motorista Parado').length).toBeGreaterThan(0));
    expect(screen.queryByText('Desvio de Rota')).toBeNull();
  });

  it('alerta de outro pedido nao contamina este', async () => {
    respostas.alerts = [{ order_id: 'outro', type: 'DRIVER_STOPPED' }];
    renderizar(<OrdersTable orders={[emTransito()]} />);
    await waitFor(() => expect(screen.getAllByText('Em Trânsito').length).toBeGreaterThan(0));
    expect(screen.queryByText('Motorista Parado')).toBeNull();
  });

  it('falha na consulta de alertas nao quebra a tabela', async () => {
    respostas.erro = new Error('sem rede');
    renderizar(<OrdersTable orders={[emTransito()]} />);
    await waitFor(() => expect(screen.getAllByText('Em Trânsito').length).toBeGreaterThan(0));
    expect(screen.queryByText('Motorista Parado')).toBeNull();
  });
});
