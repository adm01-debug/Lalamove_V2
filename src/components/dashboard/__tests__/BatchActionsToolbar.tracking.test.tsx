import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';
import { BatchActionsToolbar } from '../BatchActionsToolbar';
import type { Order } from '@/types';

vi.mock('framer-motion', async () => {
  const React = await import('react');
  const passthrough = ({ children }: { children?: ReactNode }) =>
    React.createElement('div', null, children);
  return {
    motion: { div: passthrough },
    AnimatePresence: ({ children }: { children?: ReactNode }) =>
      React.createElement(React.Fragment, null, children),
  };
});

const toastMock = vi.hoisted(() => {
  const fn = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() });
  return fn;
});

vi.mock('sonner', () => ({ toast: toastMock }));

const pedido = (over: Partial<Order>): Order => ({
  id: 'o1',
  lalamoveId: 'LM-1',
  internalOrderId: 'PED-1',
  status: 'ASSIGNING_DRIVER',
  pickupAddress: 'Rua A',
  deliveryAddress: 'Rua B',
  customerName: 'Cliente',
  customerPhone: '11999999999',
  scheduledAt: new Date('2026-12-14T10:00:00Z'),
  vehicleType: 'MOTORCYCLE',
  totalCost: 10,
  currency: 'BRL',
  tags: [],
  createdAt: new Date('2026-12-14T09:00:00Z'),
  updatedAt: new Date('2026-12-14T09:00:00Z'),
  ...over,
});

const writeText = vi.fn(async (texto: string) => {
  expect(typeof texto).toBe('string');
});

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
});

describe('BatchActionsToolbar - copiar links de rastreamento', () => {
  it('copia so o link oficial e conta o pedido sem link', async () => {
    render(
      <BatchActionsToolbar
        selectedOrders={[
          pedido({ id: 'a', internalOrderId: 'PED-A', shareLink: 'https://share.example/a' }),
          pedido({ id: 'b', internalOrderId: 'PED-B', lalamoveId: 'LM-B' }),
        ]}
        onClear={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Links/ }));

    expect(writeText).toHaveBeenCalledWith('PED-A: https://share.example/a');
    expect(writeText.mock.calls[0][0]).not.toContain('track.lalamove.com');
    await vi.waitFor(() => expect(toastMock.success).toHaveBeenCalled());
    expect(toastMock.success).toHaveBeenCalledWith('Links copiados: 1. Sem link oficial: 1.');
  });

  it('avisa e nao copia nada quando nenhum pedido tem link oficial', () => {
    render(
      <BatchActionsToolbar
        selectedOrders={[pedido({ id: 'c', internalOrderId: 'PED-C', lalamoveId: 'LM-C' })]}
        onClear={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Links/ }));

    expect(writeText).not.toHaveBeenCalled();
    expect(toastMock.error).toHaveBeenCalledWith(
      'Nenhum pedido selecionado tem link de rastreamento oficial.',
    );
  });
});
