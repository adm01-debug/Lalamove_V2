import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OrdersTable } from '../OrdersTable';
import type { Order, OrderStatus, VehicleType } from '@/types';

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
    render(<OrdersTable orders={[pedido({ status, vehicleType: 'CAR' })]} />);
    expect(screen.getAllByText(rotulo).length).toBeGreaterThan(0);
    expect(screen.queryByText(status)).toBeNull();
  });

  it('mantem os rotulos que ja existiam', () => {
    render(<OrdersTable orders={[pedido({ status: 'MATCHED', vehicleType: 'CAR' })]} />);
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
      <OrdersTable orders={[pedido({ status: 'ON_GOING', vehicleType: vehicleType as VehicleType })]} />,
    );
    expect(container.textContent).toContain(icone);
  });

  it('nao deixa a celula do veiculo vazia para um tipo desconhecido', () => {
    const o = pedido({ status: 'ON_GOING', vehicleType: 'CAR' });
    o.vehicleType = 'DRONE' as VehicleType;
    const { container } = render(<OrdersTable orders={[o]} />);
    expect(container.textContent).toContain('📦');
  });
});
