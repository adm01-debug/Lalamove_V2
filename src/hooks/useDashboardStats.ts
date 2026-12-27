import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { startOfDay, subDays } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { DashboardStats } from '@/types';
import { onTimeRate as onTimeRateOf } from '@/lib/onTimeRate';
import { qk } from '@/lib/queryKeys';
import { STATUS_IN_PROGRESS } from '../../supabase/functions/_shared/order-status-vocabulary';

export type { DashboardStats } from '@/types';

interface QueryError {
  name: string;
  error: unknown;
}

/**
 * Etapa 142: serie diaria REAL de pedidos dos ultimos 14 dias. O hero do painel
 * desenhava um sparkline gerado por `Math.random()`, apresentado como se fosse a
 * tendencia do KPI -- numero fabricado com cara de dado.
 */
export type DailyOrdersPoint = { dia: string; pedidos: number; entregues: number };

export type DashboardStatsResult = DashboardStats & {
  errors: QueryError[];
  /** 14 pontos, do dia mais antigo para hoje; dia sem pedido entra com zero. */
  ordersByDay: DailyOrdersPoint[];
};

const SERIE_DIAS = 14;

async function fetchDashboardStats(): Promise<DashboardStatsResult> {
  // O dia da operação é o de São Paulo (mesma convenção de useCachedStats/useDeliveryMetrics):
  // startOfDay(new Date()) usava o fuso da máquina de quem abre o painel.
  const today = startOfDay(TZDate.tz('America/Sao_Paulo', new Date())).toISOString();
  const thirtyDaysAgo = subDays(new Date(), 30).toISOString();

  const results = await Promise.allSettled([
    // Total orders in last 30 days. Traz `created_at`/`status` para alimentar a
    // serie diaria do painel; a contagem e feita em memoria sobre o mesmo recorte.
    supabase
      .from('lalamove_orders')
      .select('created_at, status')
      .gte('created_at', thirtyDaysAgo)
      .limit(5000),

    // Active deliveries (com motorista)
    supabase
      .from('lalamove_orders')
      .select('id', { count: 'exact', head: true })
      .in('status', [...STATUS_IN_PROGRESS]),

    // Completed today
    supabase
      .from('lalamove_orders')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'COMPLETED')
      .gte('actual_delivery', today),

    // Pending approvals
    supabase
      .from('driver_approval_queue')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'PENDING'),

    // Active alerts (not dismissed)
    supabase
      .from('alerts')
      .select('id', { count: 'exact', head: true })
      .eq('is_dismissed', false),

    // Active drivers (last active in 24h)
    supabase
      .from('drivers')
      .select('id', { count: 'exact', head: true })
      .gte('last_active_at', subDays(new Date(), 1).toISOString()),

    // Delivery times for avg calculation
    supabase
      .from('lalamove_orders')
      .select('scheduled_at, actual_delivery, estimated_delivery')
      .eq('status', 'COMPLETED')
      .not('actual_delivery', 'is', null)
      .gte('actual_delivery', thirtyDaysAgo)
      .limit(100),
  ]);

  const errors: QueryError[] = [];
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      errors.push({ name: QUERY_NAMES[index], error: result.reason });
    }
  });

  // Cada KPI é isolado: query rejeitada devolve undefined e cai no fallback, em vez
  // de derrubar as outras seis (o cast cego anterior lançava TypeError e zerava tudo).
  const value = <T,>(index: number): T | undefined =>
    results[index].status === 'fulfilled'
      ? (results[index] as PromiseFulfilledResult<T>).value
      : undefined;

  const ordersResult = value<{ data: { created_at: string; status: string }[] | null }>(0);
  const activeDeliveriesResult = value<{ count: number | null }>(1);
  const completedTodayResult = value<{ count: number | null }>(2);
  const pendingApprovalsResult = value<{ count: number | null }>(3);
  const alertsResult = value<{ count: number | null }>(4);
  const activeDriversResult = value<{ count: number | null }>(5);
  const deliveryTimesResult = value<{ data: { scheduled_at: string | null; actual_delivery: string | null; estimated_delivery: string | null }[] | null }>(6);

  // Calculate average delivery time and on-time rate (só pares completos)
  let avgDeliveryTime = 0;
  let onTimeRate = 0;
  
  if (deliveryTimesResult?.data && deliveryTimesResult.data.length > 0) {
    const complete = deliveryTimesResult.data.filter(
      (order) => order.scheduled_at && order.actual_delivery,
    );
    let totalMinutes = 0;

    complete.forEach((order) => {
      const scheduled = new Date(order.scheduled_at!).getTime();
      const actual = new Date(order.actual_delivery!).getTime();
      const diffMinutes = Math.round((actual - scheduled) / (1000 * 60));
      totalMinutes += Math.max(0, diffMinutes);
    });

    if (complete.length > 0) {
      avgDeliveryTime = Math.round(totalMinutes / complete.length);
    }
    // Fonte unica: estimated_delivery (ou scheduled_at) e o prazo contratual;
    // pedido sem prazo registrado fica fora da conta, nao vira "no prazo".
    onTimeRate = onTimeRateOf(deliveryTimesResult.data).rate ?? 0;
  }

  const ordersByDay = agruparPorDia(ordersResult?.data ?? []);
  const totalOrders = ordersResult?.data
    ? ordersByDay.reduce((soma, ponto) => soma + ponto.pedidos, 0)
    : 0;

  return {
    totalOrders,
    activeDeliveries: activeDeliveriesResult?.count ?? 0,
    completedToday: completedTodayResult?.count ?? 0,
    pendingApprovals: pendingApprovalsResult?.count ?? 0,
    alertsCount: alertsResult?.count ?? 0,
    avgDeliveryTime, // real computed average (0 when there are no complete deliveries)
    onTimeRate, // real on-time percentage (0 when there are no complete deliveries)
    activeDrivers: activeDriversResult?.count ?? 0,
    errors,
    ordersByDay,
  };
}

/**
 * Etapa 142: fecha a serie diaria no fuso da operacao (Sao Paulo), do dia mais
 * antigo para hoje. Dia sem pedido entra com zero -- buraco na serie seria lido
 * como queda, e a linha do sparkline precisa refletir a realidade do dia.
 */
function agruparPorDia(
  ordens: { created_at: string; status: string }[],
): DailyOrdersPoint[] {
  const contagem = new Map<string, { pedidos: number; entregues: number }>();

  ordens.forEach((ordem) => {
    const dia = TZDate.tz('America/Sao_Paulo', new Date(ordem.created_at)).toISOString().slice(0, 10);
    const atual = contagem.get(dia) ?? { pedidos: 0, entregues: 0 };
    atual.pedidos += 1;
    if (ordem.status === 'COMPLETED') atual.entregues += 1;
    contagem.set(dia, atual);
  });

  const hoje = new Date();
  const serie: DailyOrdersPoint[] = [];
  for (let i = SERIE_DIAS - 1; i >= 0; i -= 1) {
    const dia = TZDate.tz('America/Sao_Paulo', subDays(hoje, i)).toISOString().slice(0, 10);
    const atual = contagem.get(dia);
    serie.push({ dia, pedidos: atual?.pedidos ?? 0, entregues: atual?.entregues ?? 0 });
  }
  return serie;
}

const QUERY_NAMES = [
  'totalOrders',
  'activeDeliveries',
  'completedToday',
  'pendingApprovals',
  'alertsCount',
  'activeDrivers',
  'deliveryTimes',
] as const;

export function useDashboardStats() {
  return useQuery({
    queryKey: qk.dashboardStats.all(),
    queryFn: fetchDashboardStats,
    refetchInterval: 30000,
    refetchIntervalInBackground: false, // Refresh every 30 seconds
    staleTime: 10000,
  });
}
