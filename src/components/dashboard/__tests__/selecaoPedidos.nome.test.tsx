/**
 * WCAG 4.1.2: as caixas de selecao de pedido nao tinham nome acessivel — nem na
 * tabela (OrdersTableDesktop.tsx:69 e :211) nem no cartao do celular
 * (OrderCard.tsx:44). O leitor de tela anunciava so "caixa de selecao, nao
 * marcada", repetida linha a linha.
 *
 * Isso importa porque a selecao alimenta acoes em LOTE: sem saber qual pedido
 * esta marcado, a pessoa dispara a acao em cima do pedido errado.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OrdersTable } from '../OrdersTable';
import { OrderCard } from '../ordersTable/OrderCard';
import type { Order, OrderStatus } from '@/types';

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

function pedido(over: Partial<Order> = {}): Order {
  const base = {
    id: 'o1',
    lalamoveId: 'LM-1',
    internalOrderId: 'PED-7788',
    status: 'PENDING' as OrderStatus,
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

describe('Selecao de pedidos — nome das caixas de selecao', () => {
  it('a caixa da linha diz qual pedido seleciona', () => {
    render(<MemoryRouter><OrdersTable orders={[pedido()]} /></MemoryRouter>);
    expect(screen.getByLabelText('Selecionar pedido PED-7788')).toBeTruthy();
  });

  it('a caixa do cabecalho diz que seleciona a pagina toda', () => {
    render(<MemoryRouter><OrdersTable orders={[pedido()]} /></MemoryRouter>);
    expect(screen.getByLabelText('Selecionar todos os pedidos da página')).toBeTruthy();
  });

  it('cai no id da Lalamove quando nao ha id interno', () => {
    render(<MemoryRouter><OrdersTable orders={[pedido({ internalOrderId: undefined } as Partial<Order>)]} /></MemoryRouter>);
    expect(screen.getByLabelText('Selecionar pedido LM-1')).toBeTruthy();
  });

  it('o cartao do celular tambem nomeia a selecao', () => {
    render(
      <MemoryRouter>
        <OrderCard order={pedido()} isSelected={false} onSelect={vi.fn()} openAlerts={new Map()} />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('Selecionar pedido PED-7788')).toBeTruthy();
  });

  it('nenhuma caixa de selecao da tabela fica sem nome', () => {
    const { container } = render(
      <MemoryRouter><OrdersTable orders={[pedido(), pedido({ id: 'o2', internalOrderId: 'PED-9900' })]} /></MemoryRouter>,
    );
    const semNome = Array.from(container.querySelectorAll('[role="checkbox"]'))
      .filter((c) => !c.getAttribute('aria-label') && !c.getAttribute('aria-labelledby'));
    expect(semNome).toHaveLength(0);
  });
});
