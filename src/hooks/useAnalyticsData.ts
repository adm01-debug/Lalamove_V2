import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { OrderStatus } from '@/types';
import { format, subDays, eachDayOfInterval, startOfDay, endOfDay } from 'date-fns';
import { averageDeliveryMinutes } from '@/lib/deliveryDuration';
import { localDayKey } from '@/lib/localDay';
import {
  STATUS_IN_PROGRESS,
  STATUS_WAITING_DRIVER,
} from '../../supabase/functions/_shared/order-status-vocabulary';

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
  performanceData: { metric: string; value: string; change: number; trend: 'up' | 'down'; melhorMenor?: boolean }[];
  driverRanking: { name: string; entregas: number; rating: number | null; taxa: number }[];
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

/**
 * Contagem exata de pedidos na janela, por recorte de status. `head: true` nao
 * baixa linha nenhuma: o teto de 1000 do PostgREST nao encosta no numero.
 */
async function countOrders(startDate: string, endDate: string, status?: OrderStatus[]): Promise<number> {
  let query = supabase
    .from('lalamove_orders')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', startDate)
    .lte('created_at', endDate);
  if (status) query = query.in('status', status);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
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

  // Totais vem do banco (etapa 215): somar o array carregado descrevia so a fatia
  // de 1000 que o PostgREST devolve, e o numero do painel encolhia em silencio.
  const [totalOrders, totalCompleted, totalOngoing, totalCancelled, totalPending, prevTotalOrders, prevTotalCompleted] = await Promise.all([
    countOrders(startDate, endDate),
    countOrders(startDate, endDate, ['COMPLETED']),
    countOrders(startDate, endDate, [...STATUS_IN_PROGRESS]),
    countOrders(startDate, endDate, ['CANCELLED', 'REJECTED']),
    countOrders(startDate, endDate, [...STATUS_WAITING_DRIVER]),
    countOrders(prevStartDate, prevEndDate),
    countOrders(prevStartDate, prevEndDate, ['COMPLETED']),
  ]);

  const dateRange = eachDayOfInterval({ start: subDays(new Date(), days - 1), end: new Date() });
  const chartData: DailyChartData[] = dateRange.map(date => {
    const dateStr = localDayKey(date) ?? format(date, 'yyyy-MM-dd');
    const dayOrders = orders.filter(o => localDayKey(o.created_at) === dateStr);
    const dayApprovals = approvals.filter(a => localDayKey(a.requested_at) === dateStr);
    const dayAlerts = alerts.filter(a => localDayKey(a.created_at) === dateStr);
    return { date: format(date, 'dd/MM'), dateRaw: dateStr, pedidos: dayOrders.length, entregas: dayOrders.filter(o => o.status === 'COMPLETED').length, aprovacoes: dayApprovals.length, alertas: dayAlerts.length };
  });

  const pieData = [
    { name: 'Concluídas', value: totalCompleted, color: 'hsl(var(--success))' },
    { name: 'Em andamento', value: totalOngoing, color: 'hsl(var(--primary))' },
    { name: 'Canceladas', value: totalCancelled, color: 'hsl(var(--destructive))' },
    { name: 'Pendentes', value: totalPending, color: 'hsl(var(--warning))' },
  ].filter(d => d.value > 0);

  const calcChange = calcChangePercent;
  const calcChangeOrNull = analyticsChange;
  const prevAlertCount = (prevAlertsRes.data || []).length;
  const completedOrders = orders.filter(o => o.status === 'COMPLETED');
  const prevCompleted = prevOrders.filter(o => o.status === 'COMPLETED');

  // Media de duracao segue sobre as linhas carregadas: e a fonte unica
  // (src/lib/deliveryDuration.ts) e a coluna pesada (actual_delivery) nao ganhou
  // agregacao propria ainda. Os TOTAIS, que o dono le, ja sao exatos.
  const avgDeliveryMins = averageDeliveryMinutes(completedOrders);
  const prevAvgDeliveryMins = averageDeliveryMinutes(prevCompleted);

  const successRate = totalOrders > 0 ? ((totalCompleted / totalOrders) * 100).toFixed(1) : '0';
  const prevSuccessRate = prevTotalOrders > 0 ? ((prevTotalCompleted / prevTotalOrders) * 100) : 0;

  const performanceData = [
    {
      metric: 'Tempo médio de entrega',
      value: avgDeliveryMins === null ? 'sem dados' : `${avgDeliveryMins}min`,
      change: avgDeliveryMins === null || prevAvgDeliveryMins === null ? 0 : calcChange(avgDeliveryMins, prevAvgDeliveryMins),
      // A-FE-12: tempo menor e melhor. A seta da tela sai de `change`; este campo
      // diz para que lado fica o verde quando o indicador e de "menor e melhor".
      trend: (avgDeliveryMins === null || prevAvgDeliveryMins === null || avgDeliveryMins <= prevAvgDeliveryMins ? 'up' : 'down') as 'up' | 'down',
      melhorMenor: true,
    },
    { metric: 'Taxa de sucesso', value: `${successRate}%`, change: calcChange(parseFloat(successRate), prevSuccessRate), trend: parseFloat(successRate) >= prevSuccessRate ? 'up' as const : 'down' as const },
    // Total de motoristas e foto do agora: a frota total nao tem recorte por
    // periodo, entao nao existe janela anterior para comparar.
    { metric: 'Total de motoristas', value: `${driverCount}`, change: 0, trend: 'up' as const },
    { metric: 'Aprovações no período', value: `${approvals.length}`, change: calcChange(approvals.length, (prevApprovalsRes.data || []).length), trend: approvals.length >= (prevApprovalsRes.data || []).length ? 'up' as const : 'down' as const },
  ];

  const changes = {
    pedidos: calcChangeOrNull(totalOrders, prevTotalOrders),
    entregas: calcChangeOrNull(totalCompleted, prevTotalCompleted),
    aprovacoes: calcChangeOrNull(approvals.length, (prevApprovalsRes.data || []).length),
    alertas: calcChangeOrNull(alerts.length, prevAlertCount),
  };

  return {
    chartData,
    changes,
    pieData,
    performanceData,
    driverRanking: drivers.slice(0, 5).map(d => ({ name: d.name, entregas: d.completed_deliveries || 0, rating: d.rating === null || d.rating === undefined ? null : Number(d.rating), taxa: Number(d.success_rate) || 0 })),
    totals: { pedidos: totalOrders, entregas: totalCompleted, aprovacoes: approvals.length, alertas: alerts.length },
  };
}

export function useAnalyticsData(days: number) {
  return useQuery({
    queryKey: ['analytics-dashboard', String(days)],
    queryFn: () => fetchAnalyticsData(days),
    staleTime: 30000,
  });
}
