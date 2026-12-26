import { logger } from '@/utils/logger';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { rpcAusente } from '@/lib/rpcAusente';

export interface HeatmapPoint {
  latitude: number;
  longitude: number;
  weight: number;
}

interface DeliveryStats {
  totalDeliveries: number;
  completedDeliveries: number;
  topRegions: { address: string; count: number }[];
}

/** Pedidos ja agrupados: a RPC devolve grupos; o caminho antigo, um por pedido. */
interface GruposDoMapa {
  total: number;
  completed: number;
  pickups: { lat: number; lng: number; count: number }[];
  deliveries: { lat: number; lng: number; count: number }[];
  addresses: { address: string; count: number }[];
}

async function fetchGrupos(startISO: string): Promise<GruposDoMapa> {
  const agregado = await supabase.rpc('get_mapa_de_calor_de_entregas', { p_from: startISO });
  if (!rpcAusente(agregado.error)) {
    if (agregado.error) {
      logger.error('Error fetching heatmap data:', agregado.error);
      throw agregado.error;
    }
    return agregado.data as unknown as GruposDoMapa;
  }

  const { data: orders, error } = await supabase
    .from('lalamove_orders')
    .select('pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude, delivery_address, status')
    .gte('created_at', startISO);

  if (error) {
    logger.error('Error fetching heatmap data:', error);
    throw error;
  }

  const grupos: GruposDoMapa = {
    total: orders?.length || 0,
    completed: orders?.filter(o => o.status === 'COMPLETED').length || 0,
    pickups: [],
    deliveries: [],
    addresses: [],
  };
  (orders || []).forEach(order => {
    if (order.pickup_latitude && order.pickup_longitude) {
      grupos.pickups.push({ lat: order.pickup_latitude, lng: order.pickup_longitude, count: 1 });
    }
    if (order.delivery_latitude && order.delivery_longitude) {
      grupos.deliveries.push({ lat: order.delivery_latitude, lng: order.delivery_longitude, count: 1 });
    }
    if (order.delivery_address) {
      grupos.addresses.push({ address: order.delivery_address, count: 1 });
    }
  });
  return grupos;
}

function pontosDeCalor(grupos: GruposDoMapa['pickups']): HeatmapPoint[] {
  const mapa = new Map<string, HeatmapPoint>();
  for (const g of grupos) {
    const key = `${g.lat.toFixed(3)},${g.lng.toFixed(3)}`;
    const existing = mapa.get(key);
    if (existing) {
      existing.weight += g.count;
    } else {
      mapa.set(key, { latitude: Number(g.lat), longitude: Number(g.lng), weight: g.count });
    }
  }
  return Array.from(mapa.values());
}

async function fetchHeatmapData(days: number): Promise<{
  pickupPoints: HeatmapPoint[];
  deliveryPoints: HeatmapPoint[];
  stats: DeliveryStats;
}> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const grupos = await fetchGrupos(startDate.toISOString());

  // Region counting (by first part of address)
  const regionCount = new Map<string, number>();
  for (const { address, count } of grupos.addresses) {
    const region = address.split(',').slice(0, 2).join(',').trim();
    regionCount.set(region, (regionCount.get(region) || 0) + count);
  }

  // Top regions
  const topRegions = Array.from(regionCount.entries())
    .map(([address, count]) => ({ address, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const stats: DeliveryStats = {
    totalDeliveries: grupos.total,
    completedDeliveries: grupos.completed,
    topRegions
  };

  return {
    pickupPoints: pontosDeCalor(grupos.pickups),
    deliveryPoints: pontosDeCalor(grupos.deliveries),
    stats,
  };
}

export function useDeliveryHeatmapData(days: number = 30) {
  return useQuery({
    queryKey: ['delivery-heatmap', days],
    queryFn: () => fetchHeatmapData(days),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
