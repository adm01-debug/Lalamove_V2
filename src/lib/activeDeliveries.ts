import { supabase } from '@/integrations/supabase/client';
import { uniqueTopic } from '@/lib/realtimeTopic';
import { logger } from '@/utils/logger';

export interface ActiveDelivery {
  id: string;
  order_id: string;
  driver_id: string;
  current_latitude: number;
  current_longitude: number;
  speed: number | null;
  eta_minutes: number | null;
  is_stopped: boolean | null;
  is_on_route: boolean | null;
  last_updated?: string;
  driver?: {
    name: string;
    phone: string | null;
    vehicle_type: string;
  };
  order?: {
    lalamove_id: string;
    internal_order_id: string | null;
    customer_name: string;
    pickup_address: string;
    delivery_address: string;
    status: string;
    pickup_latitude: number | null;
    pickup_longitude: number | null;
    delivery_latitude: number | null;
    delivery_longitude: number | null;
  };
}

/**
 * Etapa 229: fonte unica de `active_tracking` da tela do mapa.
 *
 * Antes, a pagina e o `useTrackingData` (usado pelo LiveMap, GoogleMapsCanvas e
 * Google3DCanvas) consultavam a mesma tabela em paralelo, cada um com seu intervalo
 * e seu canal Realtime — 2 a 3 vezes o custo de banco pelo mesmo dado. Agora a
 * consulta e o canal vivem aqui e a pagina e o hook consomem a mesma lista.
 *
 * O select e o superconjunto das duas consultas antigas: a pagina nao precisava de
 * lat/lng, mas o mapa precisa (`useTrackingData` trazia) — manter os dois conjuntos
 * separados era exatamente o que duplicava as colunas do join.
 */
const LIST_SELECT = `
  *,
  driver:drivers(name, phone, vehicle_type),
  order:lalamove_orders(
    lalamove_id, internal_order_id, customer_name,
    pickup_address, delivery_address, status,
    pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude
  )
`;

type Listener = (linhas: ActiveDelivery[]) => void;
const inscritos = new Set<Listener>();
let cache: ActiveDelivery[] = [];
let emVoo: Promise<ActiveDelivery[] | null> | null = null;
let canal: ReturnType<typeof supabase.channel> | null = null;

/** Busca a lista uma vez e reparte com todos os inscritos. */
export async function carregarActiveDeliveries(): Promise<ActiveDelivery[] | null> {
  if (emVoo) return emVoo;
  emVoo = (async () => {
    const { data, error } = await supabase
      .from('active_tracking')
      .select(LIST_SELECT)
      .eq('tracking_status', 'ACTIVE')
      .order('last_updated', { ascending: false });
    emVoo = null;
    if (error) {
      logger.error('Error fetching tracking data:', error);
      return null;
    }
    cache = (data ?? []) as ActiveDelivery[];
    inscritos.forEach((fn) => fn(cache));
    return cache;
  })();
  return emVoo;
}

/** Limpa cache/consulta em voo — usado nos testes e ao sair da aplicacao. */
export function resetActiveDeliveriesCache() {
  cache = [];
  emVoo = null;
}

/** Assina a lista (cache + realtime). Devolve a funcao de cancelamento. */
export function assinarActiveDeliveries(ouvinte: Listener): () => void {
  inscritos.add(ouvinte);
  if (cache.length > 0) ouvinte(cache);

  if (inscritos.size === 1) {
    void carregarActiveDeliveries();
    canal = supabase
      .channel(uniqueTopic('live-map-tracking'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'active_tracking' }, () => {
        void carregarActiveDeliveries();
      })
      .subscribe();
  }

  return () => {
    inscritos.delete(ouvinte);
    if (inscritos.size === 0 && canal) {
      supabase.removeChannel(canal);
      canal = null;
    }
  };
}
