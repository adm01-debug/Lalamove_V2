import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { qk } from '@/lib/queryKeys';
import { uniqueTopic } from '@/lib/realtimeTopic';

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
  /** Etapa 131: `metadata.operator_id` — quem disparou a mensagem manual. */
  operatorId?: string | null;
  /** Etapa 131: nome legível do operador (`listar_operadores_mensagem`). */
  operatorNome?: string | null;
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

type RawOperator = { id: string; nome: string | null; email: string | null };

/**
 * Nome de quem disparou uma mensagem manual (etapa 131: coluna `operador` da
 * aba de comunicação). O ledger guarda `metadata.operator_id`; o nome sai do
 * espelho de colaboradores e, quando o e-mail não está lá, do cadastro de
 * usuários (visível só para admin — `user_email` volta nulo para os demais).
 */
async function fetchOperatorNames(ids: string[]): Promise<Record<string, string>> {
  const nomes: Record<string, string> = {};
  if (ids.length === 0) return nomes;

  const { data: colaboradores } = await supabase.rpc('listar_operadores_mensagem', {
    p_ids: ids,
  });
  for (const c of (colaboradores ?? []) as RawOperator[]) {
    if (c?.id) nomes[c.id] = c.nome || c.email || 'operador';
  }
  return nomes;
}

/**
 * Conversa trocada com o motorista a respeito de um pedido (etapa 131 do plano
 * de mensageria). Lê o ledger `notification_messages` por `order_id`, dos dois
 * sentidos (saída enviada pela operação e retorno do motorista pelo callback).
 */
export function useOrderMessages(orderId: string | undefined, options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const enabled = Boolean(orderId) && (options?.enabled ?? true);

  // Etapa 131: com `notification_messages` na publicacao `supabase_realtime`,
  // a conversa do pedido aberto atualiza na hora; o polling de 30s continua
  // como rede de seguranca caso o canal caia.
  useEffect(() => {
    if (!enabled || !orderId) return;

    const channel = supabase
      .channel(uniqueTopic(`notification_messages:${orderId}`))
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notification_messages',
          filter: `order_id=eq.${orderId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: qk.notifications.order(orderId) });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, orderId, queryClient]);

  const query = useQuery({
    queryKey: qk.notifications.order(orderId ?? ''),
    enabled,
    refetchInterval: 30000,
    queryFn: async (): Promise<OrderMessage[]> => {
      const { data, error } = await supabase
        .from('notification_messages_operator_view')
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
        operatorId:
          ((m.metadata ?? {}) as { operator_id?: string }).operator_id ?? null,
        occurred_at: m.occurred_at,
        createdAt: m.created_at,
      }));
    },
  });

  const operatorIds = useMemo(
    () =>
      Array.from(
        new Set(
          (query.data ?? [])
            .map((m) => m.operatorId)
            .filter((id): id is string => Boolean(id)),
        ),
      ).sort(),
    [query.data],
  );

  const nomesQuery = useQuery({
    queryKey: ['notification-history', 'operators', operatorIds],
    enabled: enabled && operatorIds.length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: () => fetchOperatorNames(operatorIds),
  });

  const data = useMemo(() => {
    if (!query.data) return query.data;
    const nomes = nomesQuery.data ?? {};
    return query.data.map((m) => ({
      ...m,
      operatorNome: m.operatorId ? (nomes[m.operatorId] ?? null) : null,
    }));
  }, [query.data, nomesQuery.data]);

  return { ...query, data };
}