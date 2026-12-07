import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { assinarActiveDeliveries, carregarActiveDeliveries, type ActiveDelivery } from '@/lib/activeDeliveries';
import type { VehicleFilter, StatusFilter } from '../types';
import { uniqueTopic } from '@/lib/realtimeTopic';

/**
 * Etapa 178: payload enxuto do `postgres_changes`. `tracking_status` nao esta em
 * `TrackingData` (a linha e mesclada sobre a consulta ja carregada), mas o evento
 * a traz e ela decide se a linha sai do mapa.
 */
type TrackingEventPayload = {
  eventType?: string;
  new?: (Partial<TrackingData> & { tracking_status?: string | null }) | null;
  old?: { id?: string } | null;
};

export interface TrackingData {
  id: string;
  order_id: string;
  driver_id: string;
  current_latitude: number;
  current_longitude: number;
  /** Etapa 178: horario do ultimo ping de GPS — o HUD mostra a idade do dado. */
  last_updated?: string | null;
  heading: number | null;
  speed: number | null;
  is_on_route: boolean | null;
  is_stopped: boolean | null;
  eta_minutes: number | null;
  /**
   * Etapa 77: distancia ate a proxima parada, calculada no backend pelo trigger
   * `geo_evaluate_tracking` (migracao `20261122130100:453`). Vem no `*` do select
   * mas nao esta em `types.ts` porque a coluna foi criada por migration manual.
   */
  distance_to_next_stop_m?: number | null;
  /**
   * Polyline calculada no servidor pelo job `route_plan`. Vem como `jsonb` do banco,
   * por isso `unknown` — normalizada por `parseExpectedRoute()` em `useMapMarkers`.
   * Evita chamar Directions no browser.
   */
  expected_route?: unknown;
  driver?: {
    name: string;
    vehicle_type: string;
    phone: string | null;
  };
  order?: {
    lalamove_id: string;
    internal_order_id: string | null;
    status: string;
    customer_name: string;
    pickup_address: string;
    delivery_address: string;
    pickup_latitude: number | null;
    pickup_longitude: number | null;
    delivery_latitude: number | null;
    delivery_longitude: number | null;
  };
}

/** Aplica o filtro de veiculo/status a uma linha — tambem usada na linha mesclada do evento (etapa 178). */
function filtrar(linhas: TrackingData[], vehicleFilter: VehicleFilter, statusFilter: StatusFilter): TrackingData[] {
  let filtradas = linhas;
  if (vehicleFilter !== 'ALL') {
    filtradas = filtradas.filter(t => t.driver?.vehicle_type === vehicleFilter);
  }
  if (statusFilter !== 'ALL') {
    filtradas = filtradas.filter(t => {
      if (statusFilter === 'STOPPED') return t.is_stopped === true;
      if (statusFilter === 'OFF_ROUTE') return t.is_on_route === false;
      if (statusFilter === 'IN_TRANSIT') return !t.is_stopped && t.is_on_route !== false;
      return true;
    });
  }
  return filtradas;
}

/** Janela de agrupamento dos eventos de GPS antes de aplicar no estado (etapa 178). */
export const EVENT_BATCH_MS = 400;
/** Recarga completa usada so como rede de seguranca; o caminho rapido e o evento. */
export const REFRESH_INTERVAL_MS = 30_000;

export function useTrackingData(vehicleFilter: VehicleFilter, statusFilter: StatusFilter) {
  const [trackingData, setTrackingData] = useState<TrackingData[]>([]);
  const [allTrackingData, setAllTrackingData] = useState<TrackingData[]>([]);
  const allDataRef = useRef<TrackingData[]>([]);
  const debounceRef = useRef<number | null>(null);
  const filaRef = useRef<TrackingEventPayload[]>([]);

  useEffect(() => {
    let cancelled = false;

    const aplicarDados = (linhas: TrackingData[]) => {
      allDataRef.current = linhas;
      setAllTrackingData(linhas);
      setTrackingData(filtrar(linhas, vehicleFilter, statusFilter));
    };

    /**
     * Etapa 178: aplica um update de posicao sem refazer a consulta.
     * O payload do evento so tem as colunas de `active_tracking` (sem os joins
     * `driver`/`order`), entao a linha mesclada preserva os nomes ja carregados;
     * se a linha ainda nao existe no mapa (tracking recem-criado), nao ha como
     * montar os joins aqui — o refetch do intervalo completa em ate 30 s.
     */
    const aplicarEvento = (payload: TrackingEventPayload) => {
      const linha = payload.new ?? undefined;
      const id = linha?.id ?? payload.old?.id;
      if (!id) return;

      if (payload.eventType === 'DELETE' || linha?.tracking_status === 'INACTIVE') {
        aplicarDados(allDataRef.current.filter(t => t.id !== id));
        return;
      }
      if (!linha) return;

      const mesclado = allDataRef.current.map(t =>
        t.id === id
          ? { ...t, ...(linha as TrackingData), driver: t.driver, order: t.order }
          : t,
      );
      aplicarDados(mesclado);
    };

    /**
     * Etapa 229: a consulta e o canal realtime vem da fonte unica
     * (`assinarActiveDeliveries`), compartilhada com a `LiveMapPage`. Antes cada
     * instancia deste hook (LiveMap, GoogleMapsCanvas, Google3DCanvas) abria a sua
     * propria consulta a cada 30 s e o seu proprio canal — 3x o mesmo dado.
     */
    const aplicarLista = (linhas: ActiveDelivery[]) => {
      // Descarta respostas que chegam depois do unmount / troca de filtro.
      if (cancelled) return;
      aplicarDados(linhas as unknown as TrackingData[]);
    };

    const cancelarAssinatura = assinarActiveDeliveries(aplicarLista);

    const channel = supabase
      .channel(uniqueTopic('active-tracking-changes'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'active_tracking' }, (payload) => {
        filaRef.current.push(payload as TrackingEventPayload);
        if (debounceRef.current !== null) return;
        // Agrupa a rajada de pings numa unica atualizacao de estado.
        debounceRef.current = window.setTimeout(() => {
          debounceRef.current = null;
          const fila = filaRef.current;
          filaRef.current = [];
          fila.forEach(aplicarEvento);
        }, EVENT_BATCH_MS);
      })
      .subscribe();

    // Rede de seguranca: recarrega tudo (inclusive linhas novas e joins ausentes
    // no payload). 30 s porque o caminho rapido agora e o evento.
    const interval = setInterval(() => { void carregarActiveDeliveries(); }, REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (debounceRef.current !== null) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      filaRef.current = [];
      cancelarAssinatura();
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [vehicleFilter, statusFilter]);

  return { trackingData, allTrackingData };
}
