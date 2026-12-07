import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCallback } from 'react';
import { useSLAMetricsRealtime } from './useRealtimeSubscriptions';
import { logger } from '@/utils/logger';
import { qk } from '@/lib/queryKeys';

export interface SLAMetrics {
  // Delivery metrics
  totalActiveDeliveries: number;
  onTimeDeliveries: number;
  lateDeliveries: number;
  atRiskDeliveries: number;
  onTimeRate: number | null;
  
  // Time metrics
  avgDeliveryTime: number;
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

/** Linha devolvida por `public.get_sla_metrics` (etapa 216). */
interface SLAMetricsRow {
  total_orders: number;
  total_active: number;
  on_time: number;
  late: number;
  at_risk: number;
  measured: number;
  avg_delivery_minutes: number | null;
  fastest_delivery: number | null;
  slowest_delivery: number | null;
  status_breakdown: { status: string; count: number }[] | null;
  hourly_stats: { hour: string; completed: number; onTime: number }[] | null;
}

const HOURS_OF_DAY = Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, '0')}:00`);

async function fetchSLAMetrics(): Promise<SLAMetrics> {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  // Fetch all required data in parallel
  // Pedidos vem agregados do banco (`get_sla_metrics`): baixar as linhas batia no
  // teto de 1000 do PostgREST e o painel passava a mostrar numero de menos.
  const [
    slaResult,
    activeTrackingResult,
    alertsResult,
    approvalsResult,
  ] = await Promise.all([
    supabase.rpc('get_sla_metrics', { p_from: todayStart.toISOString() }),
    supabase
      .from('active_tracking')
      .select('driver_id, tracking_status, is_stopped, is_on_route, speed')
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
    ['get_sla_metrics', slaResult.error],
    ['active_tracking', activeTrackingResult.error],
    ['alerts', alertsResult.error],
    ['driver_approval_queue', approvalsResult.error],
  ].find(([, error]) => error);
  if (falha) {
    logger.error(`Error fetching SLA metrics (${falha[0]}):`, falha[1]);
    throw falha[1];
  }

  // `rpc` devolve um array com a unica linha da funcao (SETOF de 1 linha). As
  // colunas jsonb chegam como `Json` nos tipos gerados; o cast recupera o shape.
  const sla = ((Array.isArray(slaResult.data) ? slaResult.data[0] : slaResult.data) ?? {
    total_orders: 0,
    total_active: 0,
    on_time: 0,
    late: 0,
    at_risk: 0,
    measured: 0,
    avg_delivery_minutes: null,
    fastest_delivery: null,
    slowest_delivery: null,
    status_breakdown: [],
    hourly_stats: [],
  }) as SLAMetricsRow;

  const activeTracking = activeTrackingResult.data || [];
  const alerts = alertsResult.data || [];
  const pendingApprovals = approvalsResult.data || [];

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

  // Hourly breakdown: o banco devolve so as horas com entrega; as demais ficam zeradas.
  const hourlyPorHora = new Map(
    (sla.hourly_stats ?? []).map((h) => [h.hour, { completed: h.completed, onTime: h.onTime }]),
  );
  const hourlyStats = HOURS_OF_DAY.map((hour) => ({
    hour,
    completed: hourlyPorHora.get(hour)?.completed ?? 0,
    onTime: hourlyPorHora.get(hour)?.onTime ?? 0,
  }));

  const statusBreakdown = sla.status_breakdown ?? [];

  // Sem entrega concluida hoje nao existe taxa: `null` (a tela mostra "sem dados")
  // em vez do 100% fabricado que escondia atraso. O banco devolve `measured = 0`.
  // A tela (`SLADashboardPage`) exibe e usa a taxa em pontos percentuais.
  const onTimeRateValue = sla.measured > 0 ? (sla.on_time / sla.measured) * 100 : null;

  return {
    totalActiveDeliveries: sla.total_active,
    onTimeDeliveries: sla.on_time,
    lateDeliveries: sla.late,
    atRiskDeliveries: sla.at_risk,
    onTimeRate: onTimeRateValue,
    avgDeliveryTime: sla.avg_delivery_minutes ?? 0,
    fastestDelivery: sla.fastest_delivery ?? 0,
    slowestDelivery: sla.slowest_delivery ?? 0,
    // Etapa 248: active_tracking tem uma linha por PEDIDO, entao o mesmo motorista
    // com dois pedidos contava duas vezes. A query ja filtra tracking_status =
    // 'ACTIVE' — sem esse filtro o Set arrastaria tambem quem ja encerrou.
    activeDrivers: new Set(activeTracking.map(t => t.driver_id).filter(Boolean)).size,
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
    queryKey: qk.slaMetrics.all(),
    queryFn: fetchSLAMetrics,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    staleTime: 5000,
  });

  // Use centralized realtime subscription
  // Etapa 223: `query` e objeto novo a cada render, entao dependia dele recriava
  // o callback a cada refetch (15 s + cada evento realtime) e o canal era
  // desmontado/remontado em loop, perdendo eventos. `refetch` e estavel no v5.
  const { refetch } = query;
  const handleUpdate = useCallback(() => {
    void refetch();
  }, [refetch]);

  useSLAMetricsRealtime(handleUpdate);

  return query;
}
