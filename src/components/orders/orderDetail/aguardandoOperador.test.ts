import { describe, expect, it } from 'vitest';
import { aguardandoOperador } from './aguardandoOperador';
import type { OrderMessage } from '@/hooks/useOrderMessages';

function mensagem(campos: Partial<OrderMessage> & { id: string; occurred_at: string }): OrderMessage {
  return {
    event: 'MESSAGE_INBOUND',
    direction: 'inbound',
    channel: 'whatsapp',
    status: 'delivered',
    role: 'driver',
    template_key: null,
    body_preview: null,
    recipient_phone: null,
    error_code: null,
    sent_at: null,
    delivered_at: null,
    read_at: null,
    failed_at: null,
    cost_cents: null,
    createdAt: campos.occurred_at,
    ...campos,
  };
}

describe('aguardandoOperador (etapa 115)', () => {
  it('sem mensagens nenhuma nao sinaliza nada', () => {
    expect(aguardandoOperador([])).toBe(false);
  });

  it('ultima palavra do motorista sinaliza aguardando operador', () => {
    const lista = [
      mensagem({ id: 'a', occurred_at: '2026-12-12T10:00:00Z', direction: 'outbound' }),
      mensagem({ id: 'b', occurred_at: '2026-12-12T10:05:00Z', body_preview: 'consigo entregar depois das 18h?' }),
    ];
    expect(aguardandoOperador(lista)).toBe(true);
  });

  it('depois que a operacao responde o aviso sai do pedido', () => {
    const lista = [
      mensagem({ id: 'b', occurred_at: '2026-12-12T10:05:00Z', body_preview: 'consigo entregar depois das 18h?' }),
      mensagem({
        id: 'c',
        occurred_at: '2026-12-12T10:08:00Z',
        direction: 'outbound',
        role: 'operator',
        event: 'MANUAL',
      }),
    ];
    expect(aguardandoOperador(lista)).toBe(false);
  });

  it('compara pela data e nao pela ordem da lista', () => {
    const lista = [
      mensagem({ id: 'c', occurred_at: '2026-12-12T10:08:00Z', direction: 'outbound', event: 'M3' }),
      mensagem({ id: 'b', occurred_at: '2026-12-12T10:05:00Z' }),
    ];
    expect(aguardandoOperador(lista)).toBe(false);
  });
});
