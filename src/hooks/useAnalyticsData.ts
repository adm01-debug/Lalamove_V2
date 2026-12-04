import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, subDays, eachDayOfInterval, startOfDay, endOfDay } from 'date-fns';
import { averageDeliveryMinutes } from '@/lib/deliveryDuration';
import { localDayKey } from '@/lib/localDay';

interface DailyChartData {
  date: string;
  dateRaw: string;
  pedidos: number;
  entregas: number;
  aprovacoes: number;
  alertas: number;
}

export interface AnalyticsData {
  chartData: DailyChartData[];
  pieData: { name: string; value: number; color: string }[];
  performanceData: { metric: string; value: string; change: number; trend: 'up' | 'down' }[];
  driverRanking: { name: string; entregas: number; rating: number; taxa: number }[];
  totals: { pedidos: number; entregas: number; aprovacoes: number; alertas: number };
  /** Variação percentual vs janela anterior. `null` = não havia base de comparação. */
  changes: { pedidos: number | null; entregas: number | null; aprovacoes: number | null; alertas: number | null };
}

/** Variação percentual entre duas janelas. 0 → 100 quando passou de zero. */
export function calcChangePercent(curr: number, prev: number): number {
  return prev === 0 ? (curr > 0 ? 100 : 0) : Math.round(((curr - prev) / prev) * 100);
}

/** Variação para o card: null quando não havia nada com que comparar. */
export function analyticsChange(curr: number, prev: number): number | null {
  return curr === 0 && prev === 0 ? null : calcChangePercent(curr, prev);
}

/** Total da frota: a listagem usada no ranking só traz os 10 primeiros. */
export async function countDrivers(): Promise<number> {
  const { count } = await supabase.from('drivers').select('id', { count: 'exact', head: true });
  return count ?? 0;
}

/** Janela anterior do mesmo tamanho, sem sobrepor o dia de corte da atual. */
export function previousWindow(days: number, now: Date = new Date()): { prevStartDate: string; prevEndDate: string } {
  const startDate = startOfDay(subDays(now, days - 1));
  const prevStart = startOfDay(subDays(now, (days * 2) - 1));
  const prevEnd = new Date(startDate.getTime() - 1);
  return { prevStartDate: prevStart.toISOString(), prevEndDate: prevEnd.toISOString() };
}

async function fetchAnalyticsData(days: number): Promise<AnalyticsData> {
  const startDate = startOfDay(subDays(new Date(), days - 1)).toISOString();
  const endDate = endOfDay(new Date()).toISOString();
  const { prevStartDate, prevEndDate } = previousWindow(days);

  const [ordersRes, driversRes, driverCount, approvalsRes, alertsRes, prevOrdersRes, prevApprovalsRes, prevAlertsRes] = await Promise.all([
    supabase.from('lalamove_orders').select('id, status, created_at, actual_delivery, scheduled_at, driver_id').gte('created_at', startDate).lte('created_at', endDate),
    supabase.from('drivers').select('id, name, completed_deliveries, rating, success_rate, total_deliveries').order('completed_deliveries', { ascending: false }).limit(10),
    countDrivers(),
    supabase.from('driver_approval_queue').select('id, status, requested_at').gte('requested_at', startDate).lte('requested_at', endDate),
    supabase.from('alerts').select('id, severity, created_at').gte('created_at', startDate).lte('created_at', endDate),
    supabase.from('lalamove_orders').select('id, status, actual_delivery, scheduled_at').gte('created_at', prevStartDate).lte('created_at', prevEndDate),
    supabase.from('driver_approval_queue').select('id').gte('requested_at', prevStartDate).lte('requested_at', prevEndDate),
    supabase.from('alerts').select('id').gte('created_at', prevStartDate).lte('created_at', prevEndDate),
  ]);

  const orders = ordersRes.data || [];
  const drivers = driversRes.data || [];
  const approvals = approvalsRes.data || [];
  const alerts = alertsRes.data || [];
  const prevOrders = prevOrdersRes.data || [];

  const dateRange = eachDayOfInterval({ start: subDays(new Date(), days - 1), end: new Date() });
  const chartData: DailyChartData[] = dateRange.map(date => {
    const dateStr = localDayKey(date) ?? format(date, 'yyyy-MM-dd');
    const dayOrders = orders.filter(o => localDayKey(o.created_at) === dateStr);
    const dayApprovals = approvals.filter(a => localDayKey(a.requested_at) === dateStr);
    const dayAlerts = alerts.filter(a => localDayKey(a.created_at) === dateStr);
    return { date: format(date, 'dd/MM'), dateRaw: dateStr, pedidos: dayOrders.length, entregas: dayOrders.filter(o => o.status === 'COMPLETED').length, aprovacoes: dayApprovals.length, alertas: dayAlerts.length };
  });

  const completed = orders.filter(o => o.status === 'COMPLETED').length;
  const ongoing = orders.filter(o => ['ON_GOING', 'PICKED_UP', 'MATCHED'].includes(o.status)).length;
  const cancelled = orders.filter(o => ['CANCELLED', 'REJECTED'].includes(o.status)).length;
  const pending = orders.filter(o => o.status === 'PENDING').length;

  const pieData = [
    { name: 'Concluídas', value: completed, color: 'hsl(var(--success))' },
    { name: 'Em andamento', value: ongoing, color: 'hsl(var(--primary))' },
    { name: 'Canceladas', value: cancelled, color: 'hsl(var(--destructive))' },
    { name: 'Pendentes', value: pending, color: 'hsl(var(--warning))' },
  ].filter(d => d.value > 0);

  const calcChange = calcChangePercent;
  const calcChangeOrNull = analyticsChange;
  const prevAlertCount = (prevAlertsRes.data || []).length;
  const completedOrders = orders.filter(o => o.status === 'COMPLETED');
  const prevCompleted = prevOrders.filter(o => o.status === 'COMPLETED');

  const avgDeliveryMins = averageDeliveryMinutes(completedOrders);
  const prevAvgDeliveryMins = averageDeliveryMinutes(prevCompleted);

  const successRate = orders.length > 0 ? ((completedOrders.length / orders.length) * 100).toFixed(1) : '0';
  const prevSuccessRate = prevOrders.length > 0 ? ((prevCompleted.length / prevOrders.length) * 100) : 0;

  const performanceData = [
    {
      metric: 'Tempo médio de entrega',
      value: avgDeliveryMins === null ? 'sem dados' : `${avgDeliveryMins}min`,
      change: avgDeliveryMins === null || prevAvgDeliveryMins === null ? 0 : calcChange(avgDeliveryMins, prevAvgDeliveryMins),
      trend: 'down' as const,
    },
    { metric: 'Taxa de sucesso', value: `${successRate}%`, change: calcChange(parseFloat(successRate), prevSuccessRate), trend: parseFloat(successRate) >= prevSuccessRate ? 'up' as const : 'down' as const },
    { metric: 'Total de motoristas', value: `${driverCount}`, change: 0, trend: 'up' as const },
    { metric: 'Aprovações no período', value: `${approvals.length}`, change: calcChange(approvals.length, (prevApprovalsRes.data || []).length), trend: approvals.length >= (prevApprovalsRes.data || []).length ? 'up' as const : 'down' as const },
  ];

  const changes = {
    pedidos: calcChangeOrNull(orders.length, prevOrders.length),
    entregas: calcChangeOrNull(completedOrders.length, prevCompleted.length),
    aprovacoes: calcChangeOrNull(approvals.length, (prevApprovalsRes.data || []).length),
    alertas: calcChangeOrNull(alerts.length, prevAlertCount),
  };

  return {
    chartData,
    changes,
    pieData,
    performanceData,
    driverRanking: drivers.slice(0, 5).map(d => ({ name: d.name, entregas: d.completed_deliveries || 0, rating: Number(d.rating) || 0, taxa: Number(d.success_rate) || 0 })),
    totals: { pedidos: orders.length, entregas: completedOrders.length, aprovacoes: approvals.length, alertas: alerts.length },
  };
}

export function useAnalyticsData(days: number) {
  return useQuery({
    queryKey: ['analytics-dashboard', String(days)],
    queryFn: () => fetchAnalyticsData(days),
    staleTime: 30000,
  });
}
