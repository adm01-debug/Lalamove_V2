import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OrderCard } from '../ordersTable/OrderCard';
import { AlertsPanel } from '../AlertsPanel';
import type { Alert, Order } from '@/types';
import type { OpenAlertsByOrder } from '../ordersTable/config';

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

function pedidoComContador(): { order: Order; leituras: () => number } {
  let leituras = 0;
  const order = {
    id: 'o1',
    lalamoveId: 'LM-1',
    status: 'ON_GOING',
    pickupAddress: 'Rua A, 1',
    deliveryAddress: 'Rua B, 2',
    customerName: 'Cliente',
    customerPhone: '11999999999',
    scheduledAt: new Date('2026-01-01T10:00:00Z'),
    vehicleType: 'MOTORCYCLE',
    currency: 'BRL',
    tags: [],
    createdAt: new Date('2026-01-01T09:00:00Z'),
    updatedAt: new Date('2026-01-01T09:00:00Z'),
    get totalCost() {
      leituras += 1;
      return 10;
    },
  } as unknown as Order;
  return { order, leituras: () => leituras };
}

function alertaComContador(): { alert: Alert; leituras: () => number } {
  let leituras = 0;
  const alert = {
    id: 'a1',
    type: 'LATE_DELIVERY',
    severity: 'WARNING',
    isRead: false,
    message: 'Atraso',
    createdAt: new Date(),
    get title() {
      leituras += 1;
      return 'Pedido atrasado';
    },
  } as unknown as Alert;
  return { alert, leituras: () => leituras };
}

describe('FE-091 - memo em OrderCard e AlertCard', () => {
  it('OrderCard nao redesenha quando o pai recria openAlerts com o mesmo alerta do pedido', () => {
    const { order, leituras } = pedidoComContador();
    const onSelect = vi.fn();
    const map1: OpenAlertsByOrder = new Map([['o1', new Set(['LATE_DELIVERY'] as const)]]);
    const map2: OpenAlertsByOrder = new Map([['o1', new Set(['LATE_DELIVERY'] as const)]]);

    const { rerender } = render(
      <MemoryRouter>
        <OrderCard order={order} isSelected={false} onSelect={onSelect} openAlerts={map1} />
      </MemoryRouter>,
    );
    expect(leituras()).toBe(1);

    rerender(
      <MemoryRouter>
        <OrderCard order={order} isSelected={false} onSelect={onSelect} openAlerts={map2} />
      </MemoryRouter>,
    );
    expect(leituras()).toBe(1);

    rerender(
      <MemoryRouter>
        <OrderCard order={order} isSelected onSelect={onSelect} openAlerts={map2} />
      </MemoryRouter>,
    );
    expect(leituras()).toBe(2);
  });

  it('AlertCard nao redesenha com a mesma lista e entrega o alerta clicado em onDismiss', () => {
    const { alert, leituras } = alertaComContador();
    const onDismiss = vi.fn();

    const { rerender } = render(<AlertsPanel alerts={[alert]} onDismiss={onDismiss} />);
    expect(leituras()).toBe(1);

    rerender(<AlertsPanel alerts={[alert]} onDismiss={onDismiss} />);
    expect(leituras()).toBe(1);

    fireEvent.click(screen.getByLabelText('Dispensar alerta'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith(alert);
  });
});
