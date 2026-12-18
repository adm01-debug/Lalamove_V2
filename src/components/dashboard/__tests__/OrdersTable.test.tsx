import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OrdersTable } from '../OrdersTable';
import type { Alert, Order, OrderStatus, VehicleType } from '@/types';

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
    render(<MemoryRouter><OrdersTable orders={[pedido({ status, vehicleType: 'CAR' })]} /></MemoryRouter>);
    expect(screen.getAllByText(rotulo).length).toBeGreaterThan(0);
    expect(screen.queryByText(status)).toBeNull();
  });

  it('mantem os rotulos que ja existiam', () => {
    render(<MemoryRouter><OrdersTable orders={[pedido({ status: 'MATCHED', vehicleType: 'CAR' })]} /></MemoryRouter>);
    expect(screen.getAllByText('Atribuído').length).toBeGreaterThan(0);
  });
});

describe('OrdersTable - icone do veiculo', () => {
  it.each([
    ['MPV', '🚙'],
    ['UV_FIORINO', '🚚'],
    ['TRUCK330', '🚛'],
  ] as [string, string][])('mostra o icone de %s', (vehicleType: string, icone: string) => {
    const { container } = render(
      <MemoryRouter>
        <OrdersTable orders={[pedido({ status: 'ON_GOING', vehicleType: vehicleType as VehicleType })]} />
      </MemoryRouter>,
    );
    expect(container.textContent).toContain(icone);
  });

  it('nao deixa a celula do veiculo vazia para um tipo desconhecido', () => {
    const o = pedido({ status: 'ON_GOING', vehicleType: 'CAR' });
    o.vehicleType = 'DRONE' as VehicleType;
    const { container } = render(<MemoryRouter><OrdersTable orders={[o]} /></MemoryRouter>);
    expect(container.textContent).toContain('📦');
  });
});

describe('OrdersTable - selo de Guardian', () => {
  const alerta = (over: Partial<Alert>): Alert =>
    ({
      id: 'a1',
      type: 'DRIVER_STOPPED',
      severity: 'HIGH',
      title: 'Motorista parado',
      message: 'Parado ha 22 min',
      orderId: 'o1',
      isRead: false,
      createdAt: new Date('2026-01-01T10:20:00Z'),
      ...over,
    }) as Alert;

  // QA-125: o limiar configurado era lido como desvio medido.
  it('nao marca Motorista Parado so porque o limiar configurado passa de 15 min', () => {
    const o = pedido({ status: 'ON_GOING', vehicleType: 'CAR', stalledThresholdMinutes: 30 });
    render(<MemoryRouter><OrdersTable orders={[o]} alerts={[]} /></MemoryRouter>);
    expect(screen.queryByText('Motorista Parado')).toBeNull();
  });

  it('marca Motorista Parado quando existe alerta aberto do pedido', () => {
    const o = pedido({ status: 'ON_GOING', vehicleType: 'CAR' });
    render(<MemoryRouter><OrdersTable orders={[o]} alerts={[alerta({})]} /></MemoryRouter>);
    expect(screen.getAllByText('Motorista Parado').length).toBeGreaterThan(0);
  });

  it('marca Desvio de Rota quando existe alerta aberto do pedido', () => {
    const o = pedido({ status: 'ON_GOING', vehicleType: 'CAR' });
    render(<MemoryRouter><OrdersTable orders={[o]} alerts={[alerta({ type: 'ROUTE_DEVIATION', title: 'Desvio' })]} /></MemoryRouter>);
    expect(screen.getAllByText('Desvio de Rota').length).toBeGreaterThan(0);
  });

  it('ignora alerta reconhecido e alerta de outro pedido', () => {
    const o = pedido({ status: 'ON_GOING', vehicleType: 'CAR' });
    render(
      <MemoryRouter>
        <OrdersTable
          orders={[o]}
          alerts={[
            alerta({ acknowledgedAt: new Date('2026-01-01T10:30:00Z') }),
            alerta({ id: 'a2', orderId: 'outro' }),
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.queryByText('Motorista Parado')).toBeNull();
  });
});

describe('OrdersTable - acessibilidade da linha (FE-116)', () => {
  it('a linha da tabela recebe foco e alterna a selecao com Enter/Espaco', () => {
    render(
      <MemoryRouter>
        <OrdersTable orders={[pedido({ status: 'MATCHED', vehicleType: 'CAR' })]} />
      </MemoryRouter>,
    );
    const linha = screen.getByText('LM-1').closest('tr');
    expect(linha).not.toBeNull();
    expect(linha?.tabIndex).toBe(0);
    fireEvent.keyDown(linha!, { key: 'Enter' });
    expect(linha?.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(linha!, { key: ' ' });
    expect(linha?.getAttribute('aria-selected')).toBe('false');
  });

  it('Enter no link do pedido nao dispara a selecao da linha', () => {
    render(
      <MemoryRouter>
        <OrdersTable orders={[pedido({ status: 'MATCHED', vehicleType: 'CAR' })]} />
      </MemoryRouter>,
    );
    const linha = screen.getByText('LM-1').closest('tr')!;
    const link = screen.getByRole('link', { name: 'LM-1' });
    fireEvent.keyDown(link, { key: 'Enter' });
    expect(linha.getAttribute('aria-selected')).toBe('false');
  });
});

describe('OrdersTable - link real do pedido (UX-155)', () => {
  it('o identificador do pedido e um link para /orders?pedido=<id>', () => {
    const o = pedido({ status: 'MATCHED', vehicleType: 'CAR' });
    render(<MemoryRouter><OrdersTable orders={[o]} alerts={[]} /></MemoryRouter>);
    const link = screen.getByRole('link', { name: 'LM-1' });
    expect(link.getAttribute('href')).toBe('/orders?pedido=o1');
  });
});
