import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { exigirLinhasGravadas } from '@/lib/writeGuard';
import { supabase } from '@/integrations/supabase/client';
import { qk } from '@/lib/queryKeys';

export interface WebhookEvent {
  id: string;
  event_type: string;
  lalamove_order_id: string | null;
  raw_payload: Record<string, unknown>;
  processed: boolean;
  processed_at: string | null;
  error_message: string | null;
  received_at: string;
}

interface WebhookFilters {
  eventType?: string;
  processed?: boolean | null;
  orderId?: string;
  startDate?: string;
  endDate?: string;
}

// Etapa 177: `webhook_events` cresce a cada entrega da Lalamove. A tela pedia
// as 100 mais recentes e exibia esse tamanho como "Total", e os eventos mais
// antigos so apareciam se o operador removesse os novos. Agora a listagem e
// paginada de verdade e os totais vem de count exato no banco.
export const WEBHOOK_PAGE_SIZE = 50;

export interface WebhookPage {
  rows: WebhookEvent[];
  count: number;
}

async function fetchWebhookEvents(
  filters: WebhookFilters,
  page: number,
  pageSize: number,
): Promise<WebhookPage> {
  const from = page * pageSize;
  let query = supabase
    .from('webhook_events')
    .select('*', { count: 'exact' })
    .order('received_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (filters.eventType && filters.eventType !== 'ALL') {
    query = query.eq('event_type', filters.eventType);
  }

  if (filters.processed !== null && filters.processed !== undefined) {
    query = query.eq('processed', filters.processed);
  }

  if (filters.orderId) {
    query = query.ilike('lalamove_order_id', `%${filters.orderId}%`);
  }

  if (filters.startDate) {
    query = query.gte('received_at', filters.startDate);
  }

  if (filters.endDate) {
    query = query.lte('received_at', filters.endDate);
  }

  const { data, error, count } = await query;

  if (error) throw error;
  return { rows: (data || []) as WebhookEvent[], count: count ?? 0 };
}

export interface WebhookCounts {
  total: number;
  processed: number;
  pending: number;
  errors: number;
}

async function fetchWebhookCounts(filters: WebhookFilters): Promise<WebhookCounts> {
  const head = { count: 'exact' as const, head: true };
  const base = () => {
    let q = supabase.from('webhook_events').select('*', head);
    if (filters.eventType && filters.eventType !== 'ALL') q = q.eq('event_type', filters.eventType);
    if (filters.processed !== null && filters.processed !== undefined) q = q.eq('processed', filters.processed);
    if (filters.orderId) q = q.ilike('lalamove_order_id', `%${filters.orderId}%`);
    if (filters.startDate) q = q.gte('received_at', filters.startDate);
    if (filters.endDate) q = q.lte('received_at', filters.endDate);
    return q;
  };

  const [total, processed, pending, errors] = await Promise.all([
    base(),
    base().eq('processed', true).is('error_message', null),
    base().eq('processed', false).is('error_message', null),
    base().not('error_message', 'is', null),
  ]);

  const firstError = total.error ?? processed.error ?? pending.error ?? errors.error;
  if (firstError) throw firstError;

  return {
    total: total.count ?? 0,
    processed: processed.count ?? 0,
    pending: pending.count ?? 0,
    errors: errors.count ?? 0,
  };
}

async function reprocessWebhook(id: string): Promise<void> {
  // Mark as unprocessed to trigger reprocessing
  const { error } = await supabase
    .from('webhook_events')
    .update({ 
      processed: false, 
      processed_at: null,
      error_message: null 
    })
    .eq('id', id);

  if (error) throw error;
}

async function markAsProcessed(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('webhook_events')
    .update({ 
      processed: true, 
      processed_at: new Date().toISOString() 
    })
    .eq('id', id)
    .select('id');

  if (error) throw error;
  exigirLinhasGravadas(data, 'marcar este evento como processado');
}

async function deleteWebhook(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('webhook_events')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) throw error;
  exigirLinhasGravadas(data, 'excluir este evento');
}

async function fetchEventTypes(): Promise<string[]> {
  const { data, error } = await supabase
    .from('webhook_events')
    .select('event_type')
    .order('event_type');

  if (error) throw error;
  
  const types = [...new Set((data || []).map(d => d.event_type))];
  return types;
}

export function useWebhookEvents(filters: WebhookFilters, page = 0, pageSize = WEBHOOK_PAGE_SIZE) {
  return useQuery({
    queryKey: ['webhook-events', filters, page, pageSize],
    queryFn: () => fetchWebhookEvents(filters, page, pageSize),
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function useWebhookCounts(filters: WebhookFilters) {
  return useQuery({
    queryKey: ['webhook-event-counts', filters],
    queryFn: () => fetchWebhookCounts(filters),
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function useEventTypes() {
  return useQuery({
    queryKey: qk.webhookEventTypes.all(),
    queryFn: fetchEventTypes,
  });
}

export function useReprocessWebhook() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: reprocessWebhook,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.webhookEvents.all() });
    },
  });
}

export function useMarkWebhookProcessed() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: markAsProcessed,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.webhookEvents.all() });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
}

export function useDeleteWebhook() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: deleteWebhook,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.webhookEvents.all() });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
}
