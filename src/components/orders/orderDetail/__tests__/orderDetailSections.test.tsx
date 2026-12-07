import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Dialog } from '@/components/ui/dialog';
import type { Order } from '@/types';
import { OrderDetailHeader } from '../OrderDetailHeader';
import { OrderSummarySection } from '../OrderSummarySection';
import { GuardianIntelligenceSection } from '../GuardianIntelligenceSection';
import { OrderFactsCard } from '../OrderFactsCard';

const toastInfo = vi.fn();
vi.mock('sonner', () => ({
  toast: { info: (...a: unknown[]) => toastInfo(...a), success: vi.fn(), error: vi.fn() },
}));

function withDialog(node: React.ReactNode) {
  return <Dialog open>{node}</Dialog>;
}

function makeOrder(patch: Partial<Order> = {}): Order {
  return {
    id: 'ord-1',
    lalamoveId: 'LM-123',
    internalOrderId: 'PV-900',
    status: 'ON_GOING',
    pickupAddress: 'Rua A, 10',
    deliveryAddress: 'Rua B, 20',
    customerName: 'Cliente Teste',
    customerPhone: '11999999999',
    scheduledAt: new Date('2026-01-01T10:00:00Z'),
    vehicleType: 'MOTORCYCLE',
    totalCost: 42.5,
    currency: 'BRL',
    tags: ['urgente'],
    createdAt: new Date('2026-01-01T09:00:00Z'),
    updatedAt: new Date('2026-01-01T09:00:00Z'),
    ...patch,
  } as Order;
}

describe('OrderDetailHeader', () => {
  it('mostra o id interno e o id Lalamove', () => {
    render(withDialog(<OrderDetailHeader order={makeOrder()} />));
    expect(screen.getByText('PV-900')).toBeTruthy();
    expect(screen.getByText(/LM-123/)).toBeTruthy();
  });

  it('cai para o id Lalamove no titulo quando nao ha id interno', () => {
    render(withDialog(<OrderDetailHeader order={makeOrder({ internalOrderId: undefined })} />));
    expect(screen.getByRole('heading').textContent).toBe('LM-123');
  });

  it('sem link de rastreio nao aparece o botao Rastrear', () => {
    render(withDialog(<OrderDetailHeader order={makeOrder()} />));
    expect(screen.queryByRole('button', { name: /rastrear/i })).toBeNull();
  });

  it('com link de rastreio aparece o botao Rastrear', () => {
    render(withDialog(<OrderDetailHeader order={makeOrder({ shareLink: 'https://x/abc' })} />));
    expect(screen.getByRole('button', { name: 'Abrir link de rastreio Lalamove' })).toBeTruthy();
  });
});

describe('OrderSummarySection', () => {
  it('lista cliente, telefone, coleta e entrega', () => {
    render(<OrderSummarySection order={makeOrder()} />);
    expect(screen.getByText('Cliente Teste')).toBeTruthy();
    expect(screen.getByText('11999999999')).toBeTruthy();
    expect(screen.getByText('Rua A, 10')).toBeTruthy();
    expect(screen.getByText('Rua B, 20')).toBeTruthy();
  });

  it('sem telefone nao mostra a linha do telefone', () => {
    render(<OrderSummarySection order={makeOrder({ customerPhone: '' })} />);
    expect(screen.queryByText('11999999999')).toBeNull();
  });
});

describe('GuardianIntelligenceSection', () => {
  it('em andamento mostra monitoramento de parada com limite configurado', () => {
    render(<GuardianIntelligenceSection order={makeOrder({ stalled_threshold_minutes: 30 })} />);
    expect(screen.getByText(/limite de 30 min/)).toBeTruthy();
    expect(screen.getByText(/Notificação manual configurada/)).toBeTruthy();
  });

  it('em andamento com aviso automatico escreve a mensagem de aviso ativo', () => {
    render(<GuardianIntelligenceSection order={makeOrder({ auto_notify_supplier: true })} />);
    expect(screen.getByText(/Notificação automática de fornecedor ativa/)).toBeTruthy();
  });

  it('pedido que exige POD sem foto mostra alerta critico', () => {
    render(
      <GuardianIntelligenceSection order={makeOrder({ status: 'PENDING', pod_required: true })} />,
    );
    expect(screen.getByText(/Falta Prova de Entrega/)).toBeTruthy();
  });

  it('pedido neutro sem POD obrigatorio nao renderiza o bloco', () => {
    render(<GuardianIntelligenceSection order={makeOrder({ status: 'PENDING' })} />);
    expect(screen.queryByText('Guardian Intelligence')).toBeNull();
  });

  it('fornecedor presente permite contato', () => {
    toastInfo.mockReset();
    render(<GuardianIntelligenceSection order={makeOrder({ supplier_contact: 'Fornecedor X' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Contatar via WhatsApp' }));
    expect(toastInfo).toHaveBeenCalledWith('Contatando fornecedor: Fornecedor X');
  });
});

describe('OrderFactsCard', () => {
  it('mostra custo, categoria e tags', () => {
    render(<OrderFactsCard order={makeOrder()} />);
    expect(screen.getByText('urgente')).toBeTruthy();
    expect(screen.getByText(/42,50|42\.50/)).toBeTruthy();
  });
});
