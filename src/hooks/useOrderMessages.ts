import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { qk } from '@/lib/queryKeys';

export interface OrderMessage {
  id: string;
  event: string;
  direction: 'outbound' | 'inbound';
  channel: string;
  status: string;
  role: string | null;
  template_key: string | null;
  body_preview: string | null;
  recipient_phone: string | null;
  error_code: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at: string | null;
  cost_cents: number | null;
  /** Etapa 115: `metadata.reason` do ledger — `texto_livre` pede operador. */
  reason?: string | null;
  occurred_at: string;
  createdAt: string;
}

interface RawMessage {
  id: string;
  event: string;
  direction: string;
  channel: string;
  status: string;
  role: string | null;
  template_key: string | null;
  body_preview: string | null;
  recipient_phone: string | null;
  error_code: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at: string | null;
  cost_cents: number | null;
  metadata: unknown;
  occurred_at: string;
  created_at: string;
}

const ORDER_MESSAGES_LIMIT = 100;

/**
 * Conversa trocada com o motorista a respeito de um pedido (etapa 131 do plano
 * de mensageria). Lê o ledger `notification_messages` por `order_id`, dos dois
 * sentidos (saída enviada pela operação e retorno do motorista pelo callback).
 */
export function useOrderMessages(orderId: string | undefined, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.notifications.order(orderId ?? ''),
    enabled: Boolean(orderId) && (options?.enabled ?? true),
    refetchInterval: 30000,
    queryFn: async (): Promise<OrderMessage[]> => {
      const { data, error } = await supabase
        .from('notification_messages')
        .select(
          'id, event, direction, channel, status, role, template_key, body_preview, recipient_phone, error_code, sent_at, delivered_at, read_at, failed_at, cost_cents, metadata, occurred_at, created_at',
        )
        .eq('order_id', orderId as string)
        .order('occurred_at', { ascending: false })
        .limit(ORDER_MESSAGES_LIMIT);

      if (error) throw error;

      return ((data ?? []) as unknown as RawMessage[]).map((m) => ({
        id: m.id,
        event: m.event,
        direction: m.direction === 'inbound' ? 'inbound' : 'outbound',
        channel: m.channel,
        status: m.status,
        role: m.role,
        template_key: m.template_key,
        body_preview: m.body_preview,
        recipient_phone: m.recipient_phone,
        error_code: m.error_code,
        sent_at: m.sent_at,
        delivered_at: m.delivered_at,
        read_at: m.read_at,
        failed_at: m.failed_at,
        cost_cents: m.cost_cents,
        reason: ((m.metadata ?? {}) as { reason?: string }).reason ?? null,
        occurred_at: m.occurred_at,
        createdAt: m.created_at,
      }));
    },
  });
}