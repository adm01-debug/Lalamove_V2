import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CommunicationSection } from './CommunicationSection';
import type { Order } from './tipos';

const enviadas: { data: unknown; isLoading: boolean; isError: boolean } = { data: [], isLoading: false, isError: false };

vi.mock('@/hooks/useOrderMessages', () => ({
  useOrderMessages: () => enviadas,
}));

const pedido = { id: 'pedido-1' } as Order;

describe('CommunicationSection (etapa 131)', () => {
  it('explica o vazio quando o pedido nunca trocou mensagem', () => {
    enviadas.data = [];
    render(<CommunicationSection order={pedido} />);
    expect(screen.getByText(/Nenhuma mensagem trocada com o motorista/)).toBeTruthy();
  });

  it('mostra canal, status e telefone mascarado', () => {
    enviadas.data = [
      {
        id: 'm1',
        event: 'driver_arriving',
        direction: 'outbound',
        channel: 'whatsapp',
        status: 'delivered',
        role: 'driver',
        template_key: 'aviso_a_caminho',
        body_preview: 'O motorista está a 2 km',
        recipient_phone: '+5541998887777',
        error_code: null,
        sent_at: '2026-12-09T12:00:00Z',
        delivered_at: '2026-12-09T12:00:05Z',
        read_at: null,
        failed_at: null,
        cost_cents: 12,
        occurred_at: '2026-12-09T12:00:00Z',
        createdAt: '2026-12-09T12:00:00Z',
      },
    ];
    render(<CommunicationSection order={pedido} />);
    expect(screen.getByText('WhatsApp')).toBeTruthy();
    expect(screen.getByText('Entregue')).toBeTruthy();
    expect(screen.getByText('+55 41 *****-7777')).toBeTruthy();
    expect(screen.getByText('O motorista está a 2 km')).toBeTruthy();
    expect(screen.queryByText(/998887777/)).toBeNull();
  });

  it('conta as falhas de envio no resumo', () => {
    enviadas.data = [
      {
        id: 'm2',
        event: 'driver_arriving',
        direction: 'outbound',
        channel: 'sms',
        status: 'failed',
        role: 'driver',
        template_key: 'aviso_a_caminho',
        body_preview: null,
        recipient_phone: '+5541998887777',
        error_code: 'provider_5xx',
        sent_at: null,
        delivered_at: null,
        read_at: null,
        failed_at: '2026-12-09T12:01:00Z',
        cost_cents: 0,
        occurred_at: '2026-12-09T12:01:00Z',
        createdAt: '2026-12-09T12:01:00Z',
      },
    ];
    render(<CommunicationSection order={pedido} />);
    expect(screen.getByText('1 com falha')).toBeTruthy();
    expect(screen.getByText('provider_5xx')).toBeTruthy();
  });
});