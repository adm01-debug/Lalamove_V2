import { useQuery } from '@tanstack/react-query';
import { TZDate } from '@date-fns/tz';
import { format, subDays } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { deliveryDurationMinutes } from '@/lib/deliveryDuration';

type OrderStatus = 'PENDING' | 'REJECTED' | 'MATCHED' | 'ON_GOING' | 'PICKED_UP' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED' | 'QUOTED' | 'ASSIGNING_DRIVER' | 'DELIVERING';

export interface DeliveryMetrics {
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  pendingOrders: number;
  completionRate: number;
  cancellationRate: number;
  avgDeliveryTimeMinutes: number;
  todayOrders: number;
  todayCompleted: number;
  todayCancelled: number;
  byStatus: Record<string, number>;
  byVehicleType: Record<string, number>;
  /** Total de pedidos no período (antes da paginação). Útil para "mostrando X de N". */
  totalInPeriod: number;
}

export interface DriverDeliveryStats {
  driverId: string;
  driverName: string;
  totalDeliveries: number;
  completedDeliveries: number;
  cancelledDeliveries: number;
  completionRate: number;
  avgDeliveryTimeMinutes: number;
  rating: number;
  riskLevel: string;
}

export interface DeliveryTrend {
  date: string;
  completed: number;
  cancelled: number;
  total: number;
}

async function fetchDeliveryMetrics(daysBack: number = 90): Promise<DeliveryMetrics> {
  const periodoISO = subDays(new Date(), daysBack).toISOString();
  const PAGE_SIZE = 1000;

  // Primeira página com count exact para saber o total
  const { data: firstPage, error: firstError, count: totalCount } = await supabase
    .from('lalamove_orders')
    .select('status, vehicle_type, scheduled_at, actual_delivery, estimated_delivery, created_at', { count: 'exact' })
    .gte('created_at', periodoISO)
    .range(0, PAGE_SIZE - 1);

  if (firstError) throw firstError;

  let orders = firstPage ?? [];

  // Paginação automática se houver mais de PAGE_SIZE registros
  if (totalCount && totalCount > PAGE_SIZE) {
    const extraPages = Math.ceil((totalCount - PAGE_SIZE) / PAGE_SIZE);
    const extraRequests = Array.from({ length: extraPages }, (_, i) => {
      const from = PAGE_SIZE + i * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      return supabase
        .from('lalamove_orders')
        .select('status, vehicle_type, scheduled_at, actual_delivery, estimated_delivery, created_at')
        .gte('created_at', periodoISO)
        .range(from, to);
    });
    const pages = await Promise.all(extraRequests);
    for (const page of pages) {
      if (page.data) orders = orders.concat(page.data);
    }
  }

  const byStatus: Record<string, number> = {};
  const byVehicleType: Record<string, number> = {};
  let completedCount = 0;
  let cancelledCount = 0;
  let pendingCount = 0;
  let totalDeliveryTime = 0;
  let deliveriesWithTime = 0;
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let todayOrders = 0;
  let todayCompleted = 0;
  let todayCancelled = 0;

  for (const order of (orders || [])) {
    // Status count
    byStatus[order.status] = (byStatus[order.status] || 0) + 1;
    
    // Vehicle type count
    byVehicleType[order.vehicle_type] = (byVehicleType[order.vehicle_type] || 0) + 1;
    
    // Status categories
    if (order.status === 'COMPLETED') {
      completedCount++;
      
      // Mesma regra dos outros painies: src/lib/deliveryDuration.ts
      if (deliveryDurationMinutes(order) !== null) {
        totalDeliveryTime += deliveryDurationMinutes(order) as number;
        deliveriesWithTime++;
      }
    } else if (order.status === 'CANCELLED' || order.status === 'REJECTED') {
      cancelledCount++;
    } else if (['PENDING', 'MATCHED', 'ON_GOING', 'PICKED_UP'].includes(order.status)) {
      pendingCount++;
    }
    
    // Today's orders
    if (order.created_at && new Date(order.created_at) >= today) {
      todayOrders++;
      if (order.status === 'COMPLETED') todayCompleted++;
      if (order.status === 'CANCELLED' || order.status === 'REJECTED') todayCancelled++;
    }
  }

  const total = orders?.length || 0;
  // Etapa 215: o total do cartao e o count do banco, nao o tamanho do array.
  // Se uma pagina falhar em silencio, o array encolhe e o cartao mentiria.
  const totalExato = totalCount ?? total;
  const completionRate = totalExato > 0 ? (completedCount / totalExato) * 100 : 0;
  const cancellationRate = totalExato > 0 ? (cancelledCount / totalExato) * 100 : 0;
  const avgDeliveryTimeMinutes = deliveriesWithTime > 0 ? totalDeliveryTime / deliveriesWithTime : 0;

  return {
    totalOrders: totalExato,
    completedOrders: completedCount,
    cancelledOrders: cancelledCount,
    pendingOrders: pendingCount,
    completionRate,
    cancellationRate,
    avgDeliveryTimeMinutes,
    todayOrders,
    todayCompleted,
    todayCancelled,
    byStatus,
    byVehicleType,
    totalInPeriod: totalExato,
  };
}

async function fetchDriverDeliveryStats(): Promise<DriverDeliveryStats[]> {
  // Fetch drivers with their delivery stats
  const { data: drivers, error: driversError } = await supabase
    .from('drivers')
    .select('id, name, rating, risk_level, completed_deliveries, total_deliveries');

  if (driversError) throw driversError;

  // Etapa 215: percursos paginados. Antes era um select unico, que o PostgREST
  // cortava em 1000 linhas sem aviso — com a operacao crescendo, taxa de
  // conclusao e tempo medio de cada motorista vinham sobre uma fatia.
  const PAGE_SIZE = 1000;
  const pedidos: { driver_id: string | null; status: string; scheduled_at: string | null; actual_delivery: string | null }[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data: page, error: pageError } = await supabase
      .from('lalamove_orders')
      .select('driver_id, status, scheduled_at, actual_delivery')
      .not('driver_id', 'is', null)
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (pageError) throw pageError;
    pedidos.push(...(page ?? []));
    if (!page || page.length < PAGE_SIZE) break;
  }

  const ordersByDriver: Record<string, typeof pedidos> = {};
  for (const order of pedidos) {
    if (!order.driver_id) continue;
    (ordersByDriver[order.driver_id] ??= []).push(order);
  }

  const stats: DriverDeliveryStats[] = [];

  for (const driver of (drivers || [])) {
    const driverOrders = ordersByDriver[driver.id] || [];
    let completedDeliveries = 0;
    let cancelledDeliveries = 0;
    let totalDeliveryTime = 0;
    let deliveriesWithTime = 0;

    for (const order of driverOrders) {
      if (order.status === 'COMPLETED') {
        completedDeliveries++;
        if (order.actual_delivery && order.scheduled_at) {
          const actualTime = new Date(order.actual_delivery).getTime();
          const scheduledTime = new Date(order.scheduled_at).getTime();
          const deliveryTime = (actualTime - scheduledTime) / 60000;
          if (deliveryTime > 0 && deliveryTime < 1440) {
            totalDeliveryTime += deliveryTime;
            deliveriesWithTime++;
          }
        }
      } else if (order.status === 'CANCELLED' || order.status === 'REJECTED') {
        cancelledDeliveries++;
      }
    }

    const totalDeliveries = driverOrders.length;
    const completionRate = totalDeliveries > 0 ? (completedDeliveries / totalDeliveries) * 100 : 0;
    const avgDeliveryTimeMinutes = deliveriesWithTime > 0 ? totalDeliveryTime / deliveriesWithTime : 0;

    if (totalDeliveries > 0) {
      stats.push({
        driverId: driver.id,
        driverName: driver.name,
        totalDeliveries,
        completedDeliveries,
        cancelledDeliveries,
        completionRate,
        avgDeliveryTimeMinutes,
        rating: driver.rating || 0,
        riskLevel: driver.risk_level || 'MEDIUM',
      });
    }
  }

  // Sort by total deliveries descending
  return stats.sort((a, b) => b.totalDeliveries - a.totalDeliveries);
}

async function fetchDeliveryTrends(days: number = 7): Promise<DeliveryTrend[]> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  startDate.setHours(0, 0, 0, 0);

  // Agrupa por dia no fuso de São Paulo (America/Sao_Paulo).
  const spDate = (value: Date | string): string => {
    const tzDate = typeof value === 'string'
      ? TZDate.tz('America/Sao_Paulo', value)
      : TZDate.tz('America/Sao_Paulo', value);
    return format(tzDate, 'yyyy-MM-dd');
  };

  // Group by date
  const byDate: Record<string, { completed: number; cancelled: number; total: number }> = {};
  
  // Initialize all dates
  for (let i = 0; i <= days; i++) {
    const date = new Date();
    date.setDate(date.getDate() - (days - i));
    const dateStr = spDate(date);
    byDate[dateStr] = { completed: 0, cancelled: 0, total: 0 };
  }

  // Etapa 215: uma contagem por dia e por recorte de status. Baixar as linhas
  // do periodo devolvia so a fatia de 1000 do PostgREST e os dias recentes
  // apareciam zerados em silencio.
  const datas = Object.keys(byDate);
  const contarPeriodo = async (status?: OrderStatus[]): Promise<number> => {
    let query = supabase
      .from('lalamove_orders')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', startDate.toISOString());
    if (status) query = query.in('status', status);
    const { count, error } = await query;
    if (error) throw error;
    return count ?? 0;
  };

  const [totalPeriodo, completedPeriodo, cancelledPeriodo] = await Promise.all([
    contarPeriodo(),
    contarPeriodo(['COMPLETED']),
    contarPeriodo(['CANCELLED', 'REJECTED']),
  ]);

  // O periodo consultado comeca antes do primeiro dia do grafico (a janela
  // abre em startDate), entao os dias sao contados individualmente e o resto
  // fica de fora: o total do grafico e a soma dos dias desenhados.
  const porDia = await Promise.all(
    datas.map(async (dia) => {
      const inicio = new Date(`${dia}T00:00:00-03:00`);
      const fim = new Date(inicio.getTime() + 86400000);
      const contar = async (status?: OrderStatus[]): Promise<number> => {
        let query = supabase
          .from('lalamove_orders')
          .select('id', { count: 'exact', head: true })
          .gte('created_at', inicio.toISOString())
          .lt('created_at', fim.toISOString());
        if (status) query = query.in('status', status);
        const { count, error } = await query;
        if (error) throw error;
        return count ?? 0;
      };
      const [total, completed, cancelled] = await Promise.all([
        contar(),
        contar(['COMPLETED']),
        contar(['CANCELLED', 'REJECTED']),
      ]);
      return { dia, total, completed, cancelled };
    }),
  );

  for (const { dia, total, completed, cancelled } of porDia) {
    byDate[dia] = { completed, cancelled, total };
  }

  // Guarda de consistencia: se a soma dos dias passou do periodo contado de
  // uma vez, os limites de fuso estao errados — melhor falhar que desenhar
  // numero que nao fecha.
  const somaDias = porDia.reduce((acc, d) => acc + d.total, 0);
  if (somaDias > totalPeriodo || porDia.reduce((a, d) => a + d.completed, 0) > completedPeriodo || porDia.reduce((a, d) => a + d.cancelled, 0) > cancelledPeriodo) {
    throw new Error('Contagem por dia maior que a do periodo: limites de fuso inconsistentes');
  }

  return Object.entries(byDate)
    .map(([date, stats]) => ({ date, ...stats }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function useDeliveryMetrics(daysBack: number = 90) {
  return useQuery({
    queryKey: ['metrics', 'deliveries', daysBack],
    queryFn: () => fetchDeliveryMetrics(daysBack),
    staleTime: 60000,
  });
}

export function useDriverDeliveryStats() {
  return useQuery({
    queryKey: ['metrics', 'driver-deliveries'],
    queryFn: fetchDriverDeliveryStats,
    staleTime: 60000,
  });
}

export function useDeliveryTrends(days: number = 7) {
  return useQuery({
    queryKey: ['metrics', 'delivery-trends', days],
    queryFn: () => fetchDeliveryTrends(days),
    staleTime: 60000,
  });
}
