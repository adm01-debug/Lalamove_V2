import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Dialog } from '@/components/ui/dialog';
import type { Order } from '@/types';
import { OrderDetailHeader } from '../OrderDetailHeader';
import { OrderSummarySection } from '../OrderSummarySection';
import { GuardianIntelligenceSection } from '../GuardianIntelligenceSection';
import { OrderFactsCard } from '../OrderFactsCard';

const toastInfo = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: {
    info: (...a: unknown[]) => toastInfo(...a),
    success: vi.fn(),
    error: (...a: unknown[]) => toastError(...a),
  },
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
    // item 236: o nome acessivel avisa que abre em nova aba
    expect(
      screen.getByRole('button', { name: /Abrir link de rastreio Lalamove em nova aba/ }),
    ).toBeTruthy();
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
    render(<GuardianIntelligenceSection order={makeOrder({ stalledThresholdMinutes: 30 })} />);
    expect(screen.getByText(/limite de 30 min/)).toBeTruthy();
    expect(screen.getByText(/Notificação manual configurada/)).toBeTruthy();
  });

  it('em andamento com aviso automatico escreve a mensagem de aviso ativo', () => {
    render(<GuardianIntelligenceSection order={makeOrder({ autoNotifySupplier: true })} />);
    expect(screen.getByText(/Notificação automática de fornecedor ativa/)).toBeTruthy();
  });

  it('pedido que exige POD sem foto mostra alerta critico', () => {
    render(
      <GuardianIntelligenceSection order={makeOrder({ status: 'PENDING', requiresPod: true })} />,
    );
    expect(screen.getByText(/Falta Prova de Entrega/)).toBeTruthy();
  });

  it('pedido neutro sem POD obrigatorio nao renderiza o bloco', () => {
    render(<GuardianIntelligenceSection order={makeOrder({ status: 'PENDING' })} />);
    expect(screen.queryByText('Guardian Intelligence')).toBeNull();
  });

  // Item 555: o botão só mostrava um toast. Agora abre a conversa de verdade.
  it('fornecedor com celular abre a conversa no WhatsApp/Zapp', () => {
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<GuardianIntelligenceSection order={makeOrder({ supplierContact: '11987654321' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Contatar via WhatsApp' }));
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(String(abrir.mock.calls[0][0])).toContain('5511987654321');
    abrir.mockRestore();
  });

  // Telefone tambem liga: a chamada sai pela central do Hello, com gravacao e
  // historico, em vez do celular de quem atende.
  it('fornecedor com celular tambem abre a central do Hello pelo botao Ligar', () => {
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<GuardianIntelligenceSection order={makeOrder({ supplierContact: '11987654321' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ligar' }));
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(String(abrir.mock.calls[0][0])).toBe(
      'https://hello-v3.vercel.app/calls?tel=5511987654321&origem=lalamove&ref=PV-900',
    );
    abrir.mockRestore();
  });

  it('fornecedor so com fixo nao tem WhatsApp, mas tem Ligar', () => {
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<GuardianIntelligenceSection order={makeOrder({ supplierContact: '1132234567' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ligar' }));
    expect(String(abrir.mock.calls[0][0])).toContain('tel=551132234567');
    abrir.mockRestore();
  });

  it('fornecedor com telefone que não serve para WhatsApp avisa o operador', () => {
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    toastError.mockReset();
    render(<GuardianIntelligenceSection order={makeOrder({ supplierContact: '1132234567' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Contatar via WhatsApp' }));
    expect(abrir).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
    abrir.mockRestore();
  });
});

describe('OrderFactsCard', () => {
  it('mostra custo, categoria e tags', () => {
    render(<OrderFactsCard order={makeOrder()} />);
    expect(screen.getByText('urgente')).toBeTruthy();
    expect(screen.getByText(/42,50|42\.50/)).toBeTruthy();
  });
});
