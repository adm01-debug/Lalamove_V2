import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Etapa 134 do plano de mensageria: a previa do template usa dados de um pedido
 * real. O mapa abaixo espelha `loadOrderVariables` do motor
 * (`supabase/functions/_shared/messaging/notify-driver.ts`) - mesmas chaves,
 * mesmo formato de janela em horario de Sao Paulo. Se o motor mudar o
 * vocabulario, esta previa muda junto; por isso os dois ficam citados.
 */
export type VariaveisDePrevia = Record<string, string | number>;

export const LIMITE_PEDIDOS_PREVIA = 20;

const COLUNAS_PEDIDO = [
  'lalamove_id',
  'pickup_address',
  'delivery_address',
  'customer_name',
  'pickup_contact_name',
  'scheduled_at',
  'estimated_delivery',
  'share_link',
  'requires_pod',
  'pickup_latitude',
  'pickup_longitude',
  'driver_name',
].join(', ');

export interface PedidoParaPrevia {
  id: string;
  lalamove_id: string | null;
  customer_name: string | null;
  pickup_address: string | null;
  delivery_address: string | null;
}

export interface StopParaPrevia {
  address: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  completed_at: string | null;
  stop_index: number;
}

type LinhaPedido = Record<string, unknown>;

function texto(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (typeof value === 'number') return String(value);
  return null;
}

/** Janela em horario de Sao Paulo (o painel e operado em BRT, nao em UTC). */
export function janelaBrt(value: unknown): string | null {
  const iso = texto(value);
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const local = new Date(date.getTime() - 3 * 60 * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(local.getUTCDate())}/${pad(local.getUTCMonth() + 1)} ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
}

function linkDeMapa(lat: unknown, lng: unknown): string | null {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude === 0 && longitude === 0) return null;
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

function contato(name: unknown, phone: unknown): string | null {
  const partes = [texto(name), texto(phone)].filter(Boolean);
  return partes.length ? partes.join(' - ') : null;
}

/** Mesmas variaveis que o motor monta para o aviso ao motorista. */
export function variaveisDoPedido(
  row: LinhaPedido | null,
  stops: StopParaPrevia[] = [],
): VariaveisDePrevia {
  const variaveis: VariaveisDePrevia = {};
  if (!row) return variaveis;
  const put = (key: string, value: string | number | null | undefined) => {
    if (value === null || value === undefined || value === '') return;
    variaveis[key] = value;
  };

  put('order_number', texto(row.lalamove_id));
  put('pickup_address', texto(row.pickup_address));
  put('delivery_address', texto(row.delivery_address));
  put('pickup_contact', contato(row.pickup_contact_name, row.pickup_contact_phone));
  put('delivery_contact', contato(row.customer_name, row.customer_phone));
  put('pickup_window', janelaBrt(row.scheduled_at));
  put('delivery_window', janelaBrt(row.estimated_delivery));
  put('pickup_location_link', linkDeMapa(row.pickup_latitude, row.pickup_longitude));
  put('share_link', texto(row.share_link));
  put('pickup_notes', texto(row.internal_notes));
  put('driver_name', texto(row.driver_name));
  if (row.requires_pod === true) put('pod_requirement', '\nComprovante: obrigatorio.');
  if (stops.length) put('volume_count', stops.length);

  const proximo = stops
    .filter((stop) => !stop.completed_at)
    .sort((a, b) => a.stop_index - b.stop_index)[0];
  if (proximo) {
    put('next_stop_address', texto(proximo.address));
    put('next_stop_contact', contato(proximo.contact_name, proximo.contact_phone));
  }
  return variaveis;
}

/** Pedidos recentes para o seletor de previa do editor de template. */
export function usePedidosParaPrevia() {
  return useQuery({
    queryKey: ['messaging', 'previa-pedidos'],
    staleTime: 60_000,
    queryFn: async (): Promise<PedidoParaPrevia[]> => {
      const { data, error } = await supabase
        .from('lalamove_orders')
        .select('id, lalamove_id, customer_name, pickup_address, delivery_address')
        .order('created_at', { ascending: false })
        .limit(LIMITE_PEDIDOS_PREVIA);
      if (error) throw error;
      return (data ?? []) as PedidoParaPrevia[];
    },
  });
}

/** Variaveis do pedido escolhido na previa. Sem pedido, nao consulta nada. */
export function useVariaveisDoPedido(orderId: string | null) {
  return useQuery({
    queryKey: ['messaging', 'previa-variaveis', orderId ?? ''],
    enabled: Boolean(orderId),
    staleTime: 60_000,
    queryFn: async (): Promise<VariaveisDePrevia> => {
      if (!orderId) return {};
      // Telefone e observacao vem da visao, que decide pelo papel; a tabela nao os entrega.
      const [{ data: pedido, error }, { data: telefones, error: erroTelefones }] = await Promise.all([
        supabase.from('lalamove_orders').select(COLUNAS_PEDIDO).eq('id', orderId).maybeSingle(),
        supabase
          .from('orders_operator_view')
          .select('customer_phone, pickup_contact_phone, internal_notes')
          .eq('id', orderId)
          .maybeSingle(),
      ]);
      if (error) throw error;
      if (erroTelefones) throw erroTelefones;
      const { data: stops } = await supabase
        .from('lalamove_stops_operator_view')
        .select('address, contact_name, contact_phone, completed_at, stop_index')
        .eq('order_id', orderId)
        .order('stop_index', { ascending: true });
      const linha = pedido
        ? { ...(pedido as unknown as LinhaPedido), ...(telefones as unknown as LinhaPedido | null) }
        : null;
      return variaveisDoPedido(linha, (stops ?? []) as StopParaPrevia[]);
    },
  });
}
