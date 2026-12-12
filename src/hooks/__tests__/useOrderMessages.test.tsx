import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

type FakeChannel = {
  topic: string;
  subscribed: boolean;
  handlers: Array<{ table?: string; filter?: string; cb: () => void }>;
  on: (type: string, config: { table?: string; filter?: string }, cb: () => void) => FakeChannel;
  subscribe: () => FakeChannel;
};

const realtime = vi.hoisted(() => {
  const channels: FakeChannel[] = [];
  const rows: unknown[] = [];
  const channel = (topic: string): FakeChannel => {
    const created: FakeChannel = {
      topic,
      subscribed: false,
      handlers: [],
      on(_type, config, cb) {
        created.handlers.push({ table: config?.table, filter: config?.filter, cb });
        return created;
      },
      subscribe() {
        created.subscribed = true;
        return created;
      },
    };
    channels.push(created);
    return created;
  };
  const removeChannel = (target: FakeChannel) => {
    const index = channels.indexOf(target);
    if (index >= 0) channels.splice(index, 1);
  };
  const eq = vi.fn().mockResolvedValue({ data: [], error: null });
  const query = {
    select: () => query,
    eq: (...args: unknown[]) => {
      eq(...args);
      return query;
    },
    order: () => query,
    limit: () => query,
    then: (resolve: (value: { data: unknown[]; error: null }) => unknown) =>
      resolve({ data: rows, error: null }),
  };
  const rpc = vi.fn().mockResolvedValue({ data: [], error: null });
  return { channels, channel, removeChannel, eq, from: () => query, rpc, rows };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    channel: realtime.channel,
    removeChannel: realtime.removeChannel,
    from: realtime.from,
    rpc: realtime.rpc,
  },
}));

import { useOrderMessages } from '../useOrderMessages';

function wrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
}

/**
 * Etapa 131 do plano de mensageria: a conversa do pedido precisa atualizar na
 * hora. Sem realtime o hook so atualiza por polling de 30s, e o operador ve
 * mensagem velha enquanto responde o motorista.
 */
describe('useOrderMessages (etapa 131)', () => {
  let client: QueryClient;

  beforeEach(() => {
    realtime.channels.length = 0;
    realtime.eq.mockClear();
    realtime.rpc.mockClear();
    realtime.rpc.mockResolvedValue({ data: [], error: null });
    realtime.rows.length = 0;
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    client.clear();
  });

  it('assina notification_messages filtrado pelo pedido', () => {
    const { unmount } = renderHook(() => useOrderMessages('order-1'), {
      wrapper: wrapper(client),
    });

    expect(realtime.channels).toHaveLength(1);
    const channel = realtime.channels[0];
    expect(channel.topic).toContain('notification_messages:order-1');
    expect(channel.subscribed).toBe(true);
    expect(channel.handlers[0]).toMatchObject({
      table: 'notification_messages',
      filter: 'order_id=eq.order-1',
    });

    unmount();
    expect(realtime.channels).toHaveLength(0);
  });

  it('chegada de mensagem invalida a consulta do pedido sem esperar o polling', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { unmount } = renderHook(() => useOrderMessages('order-2'), {
      wrapper: wrapper(client),
    });

    realtime.channels[0].handlers[0].cb();

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ['notification-history', 'order', 'order-2'],
      }),
    );
    unmount();
  });

  it('sem pedido ou desabilitado nao abre canal', () => {
    renderHook(() => useOrderMessages(undefined), { wrapper: wrapper(client) });
    renderHook(() => useOrderMessages('order-3', { enabled: false }), {
      wrapper: wrapper(client),
    });

    expect(realtime.channels).toHaveLength(0);
  });

  it('dois pedidos abertos usam canais diferentes', () => {
    const a = renderHook(() => useOrderMessages('order-4'), { wrapper: wrapper(client) });
    const b = renderHook(() => useOrderMessages('order-5'), { wrapper: wrapper(client) });

    expect(realtime.channels).toHaveLength(2);
    expect(realtime.channels[0].topic).not.toBe(realtime.channels[1].topic);

    a.unmount();
    b.unmount();
  });

  it('mostra quem disparou a mensagem manual (nome do operador)', async () => {
    realtime.rows.push({
      id: 'm1',
      event: 'MANUAL',
      direction: 'outbound',
      channel: 'whatsapp',
      status: 'sent',
      role: 'driver',
      template_key: null,
      body_preview: 'segue o comprovante',
      recipient_phone: '5511999998888',
      error_code: null,
      sent_at: '2026-12-27T10:00:01Z',
      delivered_at: null,
      read_at: null,
      failed_at: null,
      cost_cents: 25,
      metadata: { source: 'manual', operator_id: 'op-1' },
      occurred_at: '2026-12-27T10:00:00Z',
      created_at: '2026-12-27T10:00:00Z',
    });
    realtime.rpc.mockResolvedValue({
      data: [{ id: 'op-1', nome: 'Ana Souza', email: 'ana@promo.com' }],
      error: null,
    });

    const { result } = renderHook(() => useOrderMessages('order-9'), {
      wrapper: wrapper(client),
    });

    await waitFor(() => expect(result.current.data?.[0]?.operatorNome).toBe('Ana Souza'));
    expect(realtime.rpc).toHaveBeenCalledWith('listar_operadores_mensagem', { p_ids: ['op-1'] });
  });

  it('sem operador no ledger nao chama a RPC de nomes', async () => {
    const { result } = renderHook(() => useOrderMessages('order-10'), {
      wrapper: wrapper(client),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(realtime.rpc).not.toHaveBeenCalled();
  });
});
