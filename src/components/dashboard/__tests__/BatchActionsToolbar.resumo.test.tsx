import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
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

const abrirExterno = vi.hoisted(() => vi.fn());
vi.mock('@/lib/html', () => ({ openExternal: abrirExterno }));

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

const selecionados = [
  pedido({ id: 'a', internalOrderId: 'PED-A', supplierContact: '11977776666' }),
  pedido({ id: 'b', internalOrderId: 'PED-B', supplierContact: '11977775555' }),
  pedido({ id: 'c', internalOrderId: 'PED-C', supplierContact: undefined }),
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe('UX-139 — resumo do lote antes de abrir as conversas', () => {
  it('mostra quantos abrem e quantos ficam sem contato, e nada abre antes de confirmar', () => {
    render(<BatchActionsToolbar selectedOrders={selecionados} onClear={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /WhatsApp/ }));

    const texto = screen.getByRole('alertdialog').textContent ?? '';
    expect(texto).toContain('2 conversa(s)');
    expect(texto).toContain('1 pedido(s) ficam de fora');
    expect(texto).toContain('cliente nunca recebe');
    expect(abrirExterno).not.toHaveBeenCalled();
  });

  it('so abre as conversas depois de confirmar', () => {
    render(<BatchActionsToolbar selectedOrders={selecionados} onClear={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /WhatsApp/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Abrir conversas' }));

    expect(abrirExterno).toHaveBeenCalledTimes(1);
    expect(toastMock.info).toHaveBeenCalledWith('Abrindo conversa de 2 fornecedor(es)...');
  });

  it('cancelar nao abre nenhuma conversa', () => {
    render(<BatchActionsToolbar selectedOrders={selecionados} onClear={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /WhatsApp/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(abrirExterno).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('UX-139 — progresso e parada durante a serie de janelas', () => {
  const loteGrande = Array.from({ length: 5 }, (_, i) =>
    pedido({ id: `g${i}`, internalOrderId: `PED-G${i}`, supplierContact: `1197777666${i}` }),
  );

  beforeEach(() => {
    vi.useFakeTimers();
  });

  const confirmarAbertura = () => {
    fireEvent.click(screen.getByRole('button', { name: /WhatsApp/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Abrir conversas' }));
  };

  it('mostra o andamento e abre uma conversa a cada 500 ms', () => {
    render(<BatchActionsToolbar selectedOrders={loteGrande} onClear={vi.fn()} />);
    confirmarAbertura();

    // A primeira janela abre no proprio clique, ja com o estado do progresso no ar.
    expect(screen.getByRole('status').textContent).toContain('1 de 5');
    expect(abrirExterno).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByRole('status').textContent).toContain('2 de 5');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('2');

    act(() => {
      vi.advanceTimersByTime(500 * 3);
    });
    expect(abrirExterno).toHaveBeenCalledTimes(5);
    expect(screen.getByRole('status').textContent).toContain('5 de 5');
  });

  it('parar interrompe a serie, cancela os timers e informa quantas ficaram', () => {
    render(<BatchActionsToolbar selectedOrders={loteGrande} onClear={vi.fn()} />);
    confirmarAbertura();

    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    vi.advanceTimersByTime(500 * 10);

    expect(abrirExterno).toHaveBeenCalledTimes(1);
    expect(toastMock.info).toHaveBeenCalledWith(
      'Série interrompida: 1 conversa(s) aberta(s) e 4 não abriram.',
    );
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Pedidos Selecionados')).toBeTruthy();
  });

  it('parar depois de abertas todas as conversas nao cancela nada a mais', () => {
    render(<BatchActionsToolbar selectedOrders={loteGrande} onClear={vi.fn()} />);
    confirmarAbertura();
    vi.advanceTimersByTime(500 * 4);

    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(abrirExterno).toHaveBeenCalledTimes(5);
    expect(toastMock.info).toHaveBeenCalledWith(
      'Série interrompida: 5 conversa(s) aberta(s) e 0 não abriram.',
    );
  });

  it('limpar a selecao durante a serie tambem cancela os timers pendentes', () => {
    const onClear = vi.fn();
    render(<BatchActionsToolbar selectedOrders={loteGrande} onClear={onClear} />);
    confirmarAbertura();
    // Durante a serie a barra vira o painel de progresso e o "Limpar" sai da
    // tela; o caminho de limpar selecao passa pelo "Parar".
    expect(screen.queryByRole('button', { name: 'Limpar seleção' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    vi.advanceTimersByTime(500 * 10);

    expect(onClear).not.toHaveBeenCalled();
    expect(abrirExterno).toHaveBeenCalledTimes(1);
  });
});
