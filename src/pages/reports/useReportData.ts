import { logger } from '@/utils/logger';
import { useState, useEffect, useCallback } from 'react';
import { fetchReportOrders, fetchReportDrivers, fetchReportIncidentDriverIds } from '@/services/reportData';
import { startOfDay, endOfDay, subDays } from 'date-fns';
import { averageDeliveryMinutes, deliveryDurationMinutes, type DeliveryTimes } from '@/lib/deliveryDuration';
import { onTimeRate } from '@/lib/onTimeRate';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export interface DeliveryStats {
  totalDeliveries: number;
  completedDeliveries: number;
  cancelledDeliveries: number;
  avgDeliveryTime: number;
  onTimeRate: number;
  totalDrivers: number;
  activeDrivers: number;
}

export interface DriverPerformance {
  id: string;
  name: string;
  completedDeliveries: number;
  avgTime: number;
  rating: number | null;
  onTimeRate: number;
  incidents: number;
}

export interface DailyStats {
  date: string;
  deliveries: number;
  completed: number;
  cancelled: number;
  avgTime: number;
}

export interface VehicleDistribution {
  type: string;
  count: number;
  percentage: number;
}

/**
 * Etapa 251: preenche `avgTime` de cada dia do `dailyMap`. A duracao usa a mesma
 * regra dos demais paineis (`deliveryDurationMinutes` descarta horario invertido e
 * outlier) e a media do dia divide so pelos pedidos com duracao mensuravel — usar
 * a media do periodo em cada linha seria um valor repetido que parece diario.
 */
export function acumularAvgTimeDiario(
  orders: Array<DeliveryTimes & { created_at: string }>,
  dailyMap: Map<string, DailyStats>,
): void {
  const porDia = new Map<string, { soma: number; amostras: number }>();
  for (const order of orders) {
    const minutos = deliveryDurationMinutes(order);
    if (minutos === null) continue;
    const date = format(new Date(order.created_at), 'yyyy-MM-dd');
    if (!dailyMap.has(date)) continue;
    const acc = porDia.get(date) ?? { soma: 0, amostras: 0 };
    acc.soma += minutos;
    acc.amostras++;
    porDia.set(date, acc);
  }
  for (const [date, acc] of porDia) {
    const day = dailyMap.get(date);
    if (day) day.avgTime = Math.round(acc.soma / acc.amostras);
  }
}

/** Entregas, concluidas e canceladas de cada dia; pedido fora do periodo e ignorado. */
export function acumularContagemDiaria(
  orders: Array<{ created_at: string; status: string }>,
  dailyMap: Map<string, DailyStats>,
): void {
  for (const order of orders) {
    const day = dailyMap.get(format(new Date(order.created_at), 'yyyy-MM-dd'));
    if (!day) continue;
    day.deliveries++;
    if (order.status === 'COMPLETED') day.completed++;
    if (order.status === 'CANCELLED') day.cancelled++;
  }
}

export function useReportData(period: string) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // A-FE-20: a falha de rede/permissao ficava so no log e a tela mostrava os
  // cards com zeros, parecendo "nenhuma entrega no periodo".
  const [erro, setErro] = useState<string | null>(null);
  const [stats, setStats] = useState<DeliveryStats | null>(null);
  const [dailyStats, setDailyStats] = useState<DailyStats[]>([]);
  const [driverPerformance, setDriverPerformance] = useState<DriverPerformance[]>([]);
  const [vehicleDistribution, setVehicleDistribution] = useState<VehicleDistribution[]>([]);
  const [statusDistribution, setStatusDistribution] = useState<{ status: string; count: number }[]>([]);

  const getVehicleLabel = (type: string) => {
    const labels: Record<string, string> = { MOTORCYCLE: 'Moto', CAR: 'Carro', VAN: 'Van', TRUCK: 'Caminhão' };
    return labels[type] || type;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      PENDING: 'Pendente', MATCHED: 'Atribuído', ON_GOING: 'Em andamento',
      PICKED_UP: 'Coletado', COMPLETED: 'Concluído', CANCELLED: 'Cancelado',
      REJECTED: 'Rejeitado', EXPIRED: 'Expirado',
    };
    return labels[status] || status;
  };

  const fetchReportData = useCallback(async () => {
    setRefreshing(true);
    // Limpa a falha anterior: sem isso o "tentar novamente" que da certo
    // continuaria mostrando a tela de erro.
    setErro(null);
    const days = parseInt(period);
    const startDate = startOfDay(subDays(new Date(), days));
    const endDate = endOfDay(new Date());

    try {
      const [orders, drivers, incidents] = await Promise.all([
        fetchReportOrders(startDate, endDate),
        fetchReportDrivers(),
        fetchReportIncidentDriverIds(startDate),
      ]);

      const completedOrders = orders?.filter(o => o.status === 'COMPLETED') || [];
      const cancelledOrders = orders?.filter(o => o.status === 'CANCELLED') || [];

      const avgDeliveryMinutes = averageDeliveryMinutes(completedOrders);

      const onTimeSummary = onTimeRate(completedOrders);

      const activeDriverIds = new Set(orders?.map(o => o.driver_id).filter(Boolean));

      setStats({
        totalDeliveries: orders?.length || 0,
        completedDeliveries: completedOrders.length,
        cancelledDeliveries: cancelledOrders.length,
        avgDeliveryTime: avgDeliveryMinutes ?? 0,
        onTimeRate: onTimeSummary.rate ?? 0,
        totalDrivers: drivers?.length || 0,
        activeDrivers: activeDriverIds.size,
      });

      // Daily stats
      const dailyMap = new Map<string, DailyStats>();
      for (let i = 0; i <= days; i++) {
        const date = format(subDays(new Date(), i), 'yyyy-MM-dd');
        dailyMap.set(date, { date: format(subDays(new Date(), i), 'dd/MM', { locale: ptBR }), deliveries: 0, completed: 0, cancelled: 0, avgTime: 0 });
      }
      acumularContagemDiaria(orders ?? [], dailyMap);
      // Etapa 251: avgTime saia sempre 0 no CSV/JSON. A duracao e acumulada aqui,
      // no mesmo laco, com a mesma regra (deliveryDurationMinutes descarta horario
      // invertido e outlier) e dividida so pelos dias com entrega mensuravel.
      acumularAvgTimeDiario(orders ?? [], dailyMap);
      setDailyStats(Array.from(dailyMap.values()).reverse());

      // Vehicle distribution
      const vehicleMap = new Map<string, number>();
      orders?.forEach(order => { const type = order.vehicle_type || 'MOTORCYCLE'; vehicleMap.set(type, (vehicleMap.get(type) || 0) + 1); });
      const totalVehicles = orders?.length || 1;
      setVehicleDistribution(Array.from(vehicleMap.entries()).map(([type, count]) => ({
        type: getVehicleLabel(type), count, percentage: Math.round((count / totalVehicles) * 100),
      })));

      // Status distribution
      const statusMap = new Map<string, number>();
      orders?.forEach(order => { statusMap.set(order.status, (statusMap.get(order.status) || 0) + 1); });
      setStatusDistribution(Array.from(statusMap.entries()).map(([status, count]) => ({ status: getStatusLabel(status), count })));

      // Driver performance
      const driverStats = new Map<string, { name: string; completed: number; totalTime: number; timeCount: number; rating: number | null; onTime: number; total: number }>();
      orders?.forEach(order => {
        if (!order.driver_id) return;
        // Nota ausente fica null (não 5 nem 0): quem ainda não foi avaliado não sobe nem cai no ranking.
        const current = driverStats.get(order.driver_id) || { name: order.driver?.name || 'Desconhecido', completed: 0, totalTime: 0, timeCount: 0, rating: order.driver?.rating ?? null, onTime: 0, total: 0 };
        current.total++;
        if (order.status === 'COMPLETED') {
          current.completed++;
          const duration = deliveryDurationMinutes(order);
          if (duration !== null) { current.totalTime += duration; current.timeCount++; }
          if (order.actual_delivery && order.estimated_delivery && new Date(order.actual_delivery) <= new Date(order.estimated_delivery)) current.onTime++;
        }
        driverStats.set(order.driver_id, current);
      });

      const incidentCount = new Map<string, number>();
      incidents?.forEach(inc => { incidentCount.set(inc.driver_id, (incidentCount.get(inc.driver_id) || 0) + 1); });

      setDriverPerformance(
        Array.from(driverStats.entries())
          .map(([id, data]) => ({
            id, name: data.name, completedDeliveries: data.completed,
            avgTime: data.timeCount > 0 ? Math.round(data.totalTime / data.timeCount) : 0,
            rating: data.rating,
            onTimeRate: data.completed > 0 ? Math.round((data.onTime / data.completed) * 100) : 0,
            incidents: incidentCount.get(id) || 0,
          }))
          .sort((a, b) => b.completedDeliveries - a.completedDeliveries)
          .slice(0, 10)
      );
    } catch (error) {
      logger.error('Error fetching report data:', error);
      setErro(
        error instanceof Error && error.message
          ? error.message
          : 'Nao foi possivel carregar os relatorios.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period]);

  useEffect(() => { fetchReportData(); }, [fetchReportData]);

  return { loading, refreshing, erro, stats, dailyStats, driverPerformance, vehicleDistribution, statusDistribution, fetchReportData };
}
