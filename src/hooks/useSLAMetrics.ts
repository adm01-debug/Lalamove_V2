import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCallback } from 'react';
import { useSLAMetricsRealtime } from './useRealtimeSubscriptions';
import { logger } from '@/utils/logger';
import { calcularPontualidade, pedidoNoPrazo } from '@/lib/pontualidade';

export interface SLAMetrics {
  // Delivery metrics
  totalActiveDeliveries: number;
  onTimeDeliveries: number;
  lateDeliveries: number;
  atRiskDeliveries: number;
  onTimeRate: number | null;
  /** Pedidos entregues sem prazo registrado: ficam fora do calculo de pontualidade. */
  onTimeUnmeasurable: number;
  
  // Time metrics
  avgDeliveryTime: number;
  avgPickupTime: number;
  fastestDelivery: number;
  slowestDelivery: number;
  
  // Driver metrics
  activeDrivers: number;
  stoppedDrivers: number;
  offRouteDrivers: number;
  avgDriverSpeed: number;
  
  // Alert metrics
  criticalAlerts: number;
  warningAlerts: number;
  pendingApprovals: number;
  
  // Hourly breakdown
  hourlyStats: { hour: string; completed: number; onTime: number }[];
  
  // Status breakdown
  statusBreakdown: { status: string; count: number }[];
}

async function fetchSLAMetrics(): Promise<SLAMetrics> {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  // Fetch all required data in parallel
  const [
    ordersResult,
    activeTrackingResult,
    alertsResult,
    approvalsResult,
  ] = await Promise.all([
    supabase
      .from('lalamove_orders')
      .select('status, scheduled_at, estimated_delivery, actual_delivery, created_at')
      .gte('created_at', todayStart.toISOString()),
    supabase
      .from('active_tracking')
      .select('tracking_status, is_stopped, is_on_route, speed')
      .eq('tracking_status', 'ACTIVE'),
    supabase
      .from('alerts')
      .select('severity')
      .eq('is_dismissed', false)
      .gte('created_at', todayStart.toISOString()),
    supabase
      .from('driver_approval_queue')
      .select('id')
      .eq('status', 'PENDING'),
  ]);

  // Falha de consulta nao pode virar "100% no prazo": quem decide o que mostrar
  // e a tela, que ja tem o ramo de erro (`SLADashboardPage`, `error || !metrics`).
  const falha = [
    ['lalamove_orders', ordersResult.error],
    ['active_tracking', activeTrackingResult.error],
    ['alerts', alertsResult.error],
    ['driver_approval_queue', approvalsResult.error],
  ].find(([, error]) => error);
  if (falha) {
    logger.error(`Error fetching SLA metrics (${falha[0]}):`, falha[1]);
    throw falha[1];
  }

  const orders = ordersResult.data || [];
  const activeTracking = activeTrackingResult.data || [];
  const alerts = alertsResult.data || [];
  const pendingApprovals = approvalsResult.data || [];
  const completedOrders = orders.filter(o => o.status === 'COMPLETED');
  const activeOrders = orders.filter(o => ['ON_GOING', 'PICKED_UP', 'MATCHED'].includes(o.status));
  
  // Pontualidade: regra unica em src/lib/pontualidade.ts. Pedido sem prazo
  // registrado nao conta como pontual — fica fora do denominador.
  const pontualidade = calcularPontualidade(completedOrders);
  const onTimeOrders = completedOrders.filter(o => pedidoNoPrazo(o) === true);
  const lateOrders = completedOrders.filter(o => pedidoNoPrazo(o) === false);

  // At-risk: active orders with ETA exceeded or about to exceed
  const atRiskOrders = activeOrders.filter(o => {
    if (!o.estimated_delivery) return false;
    const eta = new Date(o.estimated_delivery);
    const buffer = 10 * 60 * 1000; // 10 minutes
    return eta.getTime() - buffer <= now.getTime();
  });

  // Calculate time metrics
  const deliveryTimes = completedOrders
    .filter(o => o.actual_delivery && o.scheduled_at)
    .map(o => {
      const start = new Date(o.scheduled_at!).getTime();
      const end = new Date(o.actual_delivery!).getTime();
      return (end - start) / (1000 * 60); // in minutes
    })
    .filter(t => t > 0 && t < 480); // filter outliers

  const avgDeliveryTime = deliveryTimes.length > 0 
    ? Math.round(deliveryTimes.reduce((a, b) => a + b, 0) / deliveryTimes.length)
    : 0;
  const fastestDelivery = deliveryTimes.length > 0 ? Math.round(Math.min(...deliveryTimes)) : 0;
  const slowestDelivery = deliveryTimes.length > 0 ? Math.round(Math.max(...deliveryTimes)) : 0;

  // Driver metrics
  const stoppedDrivers = activeTracking.filter(t => t.is_stopped).length;
  const offRouteDrivers = activeTracking.filter(t => !t.is_on_route).length;
  const speeds = activeTracking
    .map(t => Number(t.speed) || 0)
    .filter(s => s > 0);
  const avgDriverSpeed = speeds.length > 0
    ? Math.round(speeds.reduce((a, b) => a + b, 0) / speeds.length)
    : 0;

  // Alert metrics
  const criticalAlerts = alerts.filter(a => a.severity === 'CRITICAL').length;
  const warningAlerts = alerts.filter(a => a.severity === 'WARNING').length;

  // Hourly breakdown
  const hourlyMap = new Map<string, { completed: number; onTime: number }>();
  for (let i = 0; i < 24; i++) {
    const hour = i.toString().padStart(2, '0') + ':00';
    hourlyMap.set(hour, { completed: 0, onTime: 0 });
  }
  
  completedOrders.forEach(o => {
    if (o.actual_delivery) {
      const hour = new Date(o.actual_delivery).getHours().toString().padStart(2, '0') + ':00';
      const stats = hourlyMap.get(hour) || { completed: 0, onTime: 0 };
      stats.completed++;
      if (!o.estimated_delivery || new Date(o.actual_delivery) <= new Date(o.estimated_delivery)) {
        stats.onTime++;
      }
      hourlyMap.set(hour, stats);
    }
  });

  const hourlyStats = Array.from(hourlyMap.entries()).map(([hour, stats]) => ({
    hour,
    ...stats
  }));

  // Status breakdown
  const statusCount = new Map<string, number>();
  orders.forEach(o => {
    statusCount.set(o.status, (statusCount.get(o.status) || 0) + 1);
  });
  const statusBreakdown = Array.from(statusCount.entries()).map(([status, count]) => ({
    status,
    count
  }));

  // Sem pedido mensuravel nao existe taxa: `null` (a tela mostra "sem dados")
  // em vez do 100% fabricado que escondia atraso.
  const onTimeRate = pontualidade.taxa;

  return {
    totalActiveDeliveries: activeOrders.length,
    onTimeDeliveries: onTimeOrders.length,
    lateDeliveries: lateOrders.length,
    atRiskDeliveries: atRiskOrders.length,
    onTimeRate,
    onTimeUnmeasurable: pontualidade.semPrazo,
    avgDeliveryTime,
    avgPickupTime: Math.round(avgDeliveryTime * 0.3), // Estimate
    fastestDelivery,
    slowestDelivery,
    activeDrivers: activeTracking.length,
    stoppedDrivers,
    offRouteDrivers,
    avgDriverSpeed,
    criticalAlerts,
    warningAlerts,
    pendingApprovals: pendingApprovals.length,
    hourlyStats,
    statusBreakdown
  };
}

export function useSLAMetrics() {
  const query = useQuery({
    queryKey: ['sla-metrics'],
    queryFn: fetchSLAMetrics,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    staleTime: 5000,
  });

  // Use centralized realtime subscription
  const handleUpdate = useCallback(() => {
    query.refetch();
  }, [query]);

  useSLAMetricsRealtime(handleUpdate);

  return query;
}
