import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Order } from '@/types';
import type { Stop, StopProof, TrackingMapData } from './tipos';

export function useOrderDetailData(
  order: Order | null,
  open: boolean,
): {
  stopsData: Stop[] | undefined;
  stopsError: boolean;
  refetchStops: () => unknown;
  stopsFetching: boolean;
  proofsData: StopProof[] | undefined;
  trackingMapData: TrackingMapData | null | undefined;
} {
  const {
    data: stopsData,
    isError: stopsError,
    refetch: refetchStops,
    isFetching: stopsFetching,
  // Fetch POD/POP stops data (delivery code). A parada vem pela visao (sem `contact_phone`); o comprovante vem
  // em consulta propria porque a visao nao tem chave para o embed `lalamove_stop_proofs`.
  } = useQuery({
    queryKey: ['order-stops', order?.id],
    queryFn: async (): Promise<Stop[]> => {
      if (!order?.id) return [];
      const { data, error } = await supabase
        .from('lalamove_stops_operator_view')
        .select('*')
        .eq('order_id', order.id)
        .order('stop_index');
      // Sem o throw, isError nunca fica true e a falha aparece como "pedido sem paradas"
      if (error) throw error;
      return (data ?? []) as Stop[];
    },
    enabled: !!order?.id && open,
  });

  const { data: proofsData } = useQuery({
    queryKey: ['order-stop-proofs', order?.id],
    queryFn: async (): Promise<StopProof[]> => {
      if (!order?.id) return [];
      const { data, error } = await supabase
        .from('lalamove_stop_proofs')
        .select('*')
        .eq('order_id', order.id);
      if (error) throw error;
      return (data ?? []) as StopProof[];
    },
    enabled: !!order?.id && open,
  });

  /**
   * Etapa 58 — dados do mini-mapa: coordenadas ficam em `lalamove_orders` (o objeto
   * `Order` da UI não carrega lat/lng) e a rota contratada em `active_tracking`.
   */
  const { data: trackingMapData } = useQuery({
    queryKey: ['order-tracking-map', order?.id],
    queryFn: async () => {
      if (!order?.id) return null;
      const [{ data: coords }, { data: tracking }] = await Promise.all([
        supabase
          .from('lalamove_orders')
          .select('pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude')
          .eq('id', order.id)
          .maybeSingle(),
        supabase
          .from('active_tracking')
          .select('current_latitude, current_longitude, expected_route, tracking_status')
          .eq('order_id', order.id)
          .order('last_updated', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      const num = (v: unknown): number | null => {
        if (v === null || v === undefined || v === '') return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
      };
      return {
        pickup: coords
          ? { lat: num(coords.pickup_latitude), lng: num(coords.pickup_longitude) }
          : null,
        delivery: coords
          ? { lat: num(coords.delivery_latitude), lng: num(coords.delivery_longitude) }
          : null,
        driver: tracking
          ? { lat: num(tracking.current_latitude), lng: num(tracking.current_longitude) }
          : null,
        expectedRoute: tracking?.expected_route ?? null,
        // Etapa 79: o mini-mapa é lazy — só monta quando o rastreio está de fato ativo.
        isTrackingActive: tracking?.tracking_status === 'ACTIVE',
      };
    },
    enabled: !!order?.id && open,
  });

  return { stopsData, stopsError, refetchStops, stopsFetching, proofsData, trackingMapData };
}
