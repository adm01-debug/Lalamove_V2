import { subDays, startOfDay, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { dominantCurrency, sumCents } from '@/lib/money';
import { onTimeRate as onTimeRateOf } from '@/lib/onTimeRate';
import { coordKey } from '@/hooks/useRegionResolver';
import {
  extractRegion,
  isCancelled,
  isCompleted,
  round,
  type AdvancedReportFilters,
  type ComparisonSummary,
  type CostSummary,
  type DailyComparisonPoint,
  type DailyPoint,
  type FilterOptions,
  type GeoRow,
  type OrderRow,
  type PerformanceSummary,
  type WeightedGeoPoint,
} from './tipos';

/** Opções de filtro derivadas do universo do período (antes dos filtros locais). */
export function buildFilterOptions(rows: OrderRow[]): FilterOptions {
  const costCenters = new Set<string>();
  const departments = new Set<string>();
  const statuses = new Set<string>();
  const vehicles = new Set<string>();
  const drivers = new Set<string>();
  rows.forEach((r) => {
    if (r.cost_center) costCenters.add(r.cost_center);
    if (r.department) departments.add(r.department);
    if (r.status) statuses.add(r.status);
    if (r.vehicle_type) vehicles.add(r.vehicle_type);
    if (r.driver?.name) drivers.add(r.driver.name);
  });
  return {
    costCenters: Array.from(costCenters).sort(),
    departments: Array.from(departments).sort(),
    statuses: Array.from(statuses).sort(),
    vehicles: Array.from(vehicles).sort(),
    drivers: Array.from(drivers).sort(),
  };
}

/** Predicado de filtros avançados reutilizável (período atual e anterior). */
export function buildPredicate(filters: AdvancedReportFilters): (r: OrderRow) => boolean {
  const term = filters.search.trim().toLowerCase();
  const costMin = filters.costMin.trim() === '' ? null : Number(filters.costMin);
  const costMax = filters.costMax.trim() === '' ? null : Number(filters.costMax);
  const hasMin = costMin != null && Number.isFinite(costMin);
  const hasMax = costMax != null && Number.isFinite(costMax);
  return (r: OrderRow): boolean => {
    if (filters.status !== 'all' && r.status !== filters.status) return false;
    if (filters.vehicleType !== 'all' && r.vehicle_type !== filters.vehicleType) return false;
    if (filters.costCenter !== 'all' && r.cost_center !== filters.costCenter) return false;
    if (filters.department !== 'all' && r.department !== filters.department) return false;
    if (filters.driver !== 'all' && (r.driver?.name || '') !== filters.driver) return false;
    if (filters.urgency === 'urgent' && !r.is_urgent) return false;
    if (filters.urgency === 'normal' && r.is_urgent) return false;
    if (hasMin || hasMax) {
      const c = r.total_cost;
      if (c == null) return false;
      if (hasMin && c < (costMin as number)) return false;
      if (hasMax && c > (costMax as number)) return false;
    }
    if (term) {
      const hay = [
        r.customer_name,
        r.internal_order_id,
        r.lalamove_id,
        r.delivery_address,
        r.department,
        r.cost_center,
        r.driver?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  };
}

export function buildCostSummary(filtered: OrderRow[]): CostSummary {
  const valorDe = (r: OrderRow) => (typeof r.total_cost === 'number' && r.total_cost > 0 ? r.total_cost : null);
  const totalCost = sumCents(filtered.map(valorDe));
  const currency = dominantCurrency(filtered.map((r) => ({ currency: r.currency, cost: valorDe(r) })));

  // Mesma denominacao para todo "custo medio": pedidos COM custo. Antes a
  // media por centro de custo dividia pelo total do grupo e o custo/km dividia
  // o custo de alguns pedidos pela distancia de todos (M-045).
  const groups = new Map<string, { count: number; costCount: number; values: number[] }>();
  filtered.forEach((r) => {
    const key = r.department || r.cost_center || 'Sem centro de custo';
    const g = groups.get(key) || { count: 0, costCount: 0, values: [] };
    g.count += 1;
    const v = valorDe(r);
    if (v !== null) g.costCount += 1;
    g.values.push(v ?? 0);
    groups.set(key, g);
  });

  const byGroup = Array.from(groups.entries())
    .map(([label, g]) => {
      const total = sumCents(g.values);
      return {
        label,
        count: g.count,
        total: round(total, 2),
        avg: g.costCount ? round(total / g.costCount, 2) : 0,
        percentage: totalCost ? round((total / totalCost) * 100, 1) : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  const costCount = filtered.filter((r) => valorDe(r) !== null).length;
  const kmComCusto = filtered.reduce(
    (acc, r) => acc + (valorDe(r) !== null ? (r.distance_meters || 0) : 0),
    0,
  ) / 1000;

  return {
    totalCost: round(totalCost, 2),
    avgCost: costCount ? round(totalCost / costCount, 2) : 0,
    costPerKm: kmComCusto > 0 ? round(totalCost / kmComCusto, 2) : 0,
    currency,
    byGroup,
  };
}

export function buildPerformanceSummary(filtered: OrderRow[]): PerformanceSummary {
  const total = filtered.length;
  const completed = filtered.filter((r) => isCompleted(r.status)).length;
  const cancelled = filtered.filter((r) => isCancelled(r.status)).length;

  const durations = filtered.filter((r) => (r.duration_minutes || 0) > 0);
  const avgDuration = durations.length
    ? round(durations.reduce((a, r) => a + (r.duration_minutes || 0), 0) / durations.length)
    : 0;

  const delays = filtered.filter((r) => r.delay_minutes != null);
  const avgDelay = delays.length
    ? round(delays.reduce((a, r) => a + (r.delay_minutes || 0), 0) / delays.length)
    : 0;

  const completedRows = filtered.filter((r) => isCompleted(r.status));
  const onTimeSummary = onTimeRateOf(completedRows);

  const podRequired = filtered.filter((r) => r.requires_pod);
  const podDone = podRequired.filter((r) => r.pod_received).length;

  return {
    total,
    completed,
    cancelled,
    completionRate: total ? round((completed / total) * 100, 1) : 0,
    cancellationRate: total ? round((cancelled / total) * 100, 1) : 0,
    avgDuration,
    avgDelay,
    onTimeRate: onTimeSummary.rate ?? 0,
    podComplianceRate: podRequired.length ? round((podDone / podRequired.length) * 100, 1) : 0,
  };
}

/** Pontos enriquecidos com métricas para ponderar o heatmap (volume/custo/atraso). */
export function buildGeoPoints(filtered: OrderRow[]): WeightedGeoPoint[] {
  return filtered
    .filter((r) => r.delivery_latitude != null && r.delivery_longitude != null)
    .map((r) => ({
      lat: Number(r.delivery_latitude),
      lng: Number(r.delivery_longitude),
      cost: Number(r.total_cost) || 0,
      delay: Math.max(0, Number(r.delay_minutes) || 0),
    }));
}

export function buildGeography(
  filtered: OrderRow[],
  resolvedRegions: Record<string, string>,
): GeoRow[] {
  const map = new Map<
    string,
    { count: number; cost: number; distance: number; distCount: number; delay: number; delayCount: number; onTime: number; completed: number; doEndereco: boolean }
  >();
  filtered.forEach((r) => {
    const geocoded =
      r.delivery_latitude != null && r.delivery_longitude != null
        ? resolvedRegions[coordKey(Number(r.delivery_latitude), Number(r.delivery_longitude))]
        : undefined;
    const region = geocoded || extractRegion(r.delivery_address);
    const g =
      map.get(region) ||
      { count: 0, cost: 0, distance: 0, distCount: 0, delay: 0, delayCount: 0, onTime: 0, completed: 0, doEndereco: true };
    if (geocoded) g.doEndereco = false;
    g.count += 1;
    g.cost += r.total_cost || 0;
    if (r.distance_meters) {
      g.distance += r.distance_meters;
      g.distCount += 1;
    }
    if (r.delay_minutes != null) {
      g.delay += r.delay_minutes;
      g.delayCount += 1;
    }
    if (isCompleted(r.status)) {
      g.completed += 1;
      if ((r.delay_minutes || 0) <= 0) g.onTime += 1;
    }
    map.set(region, g);
  });

  return Array.from(map.entries())
    .map(([region, g]) => ({
      region,
      doEndereco: g.doEndereco,
      count: g.count,
      totalCost: round(g.cost, 2),
      avgDistanceKm: g.distCount ? round(g.distance / g.distCount / 1000, 1) : 0,
      avgDelay: g.delayCount ? round(g.delay / g.delayCount) : 0,
      onTimeRate: g.completed ? round((g.onTime / g.completed) * 100, 1) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);
}

export function buildDaily(filtered: OrderRow[], period: string): DailyPoint[] {
  const days = parseInt(period, 10) || 30;
  const map = new Map<string, DailyPoint & { delaySum: number; delayCount: number }>();
  for (let i = 0; i <= days; i++) {
    const key = format(subDays(new Date(), i), 'yyyy-MM-dd');
    map.set(key, {
      date: format(subDays(new Date(), i), 'dd/MM', { locale: ptBR }),
      deliveries: 0,
      cost: 0,
      avgDelay: 0,
      delaySum: 0,
      delayCount: 0,
    });
  }
  filtered.forEach((r) => {
    const key = format(new Date(r.created_at), 'yyyy-MM-dd');
    const point = map.get(key);
    if (!point) return;
    point.deliveries += 1;
    point.cost += r.total_cost || 0;
    if (r.delay_minutes != null) {
      point.delaySum += r.delay_minutes;
      point.delayCount += 1;
    }
  });
  return Array.from(map.values())
    .map((p) => ({
      date: p.date,
      deliveries: p.deliveries,
      cost: round(p.cost, 2),
      avgDelay: p.delayCount ? round(p.delaySum / p.delayCount) : 0,
    }))
    .reverse();
}

export function buildComparison(filtered: OrderRow[], prevFiltered: OrderRow[]): ComparisonSummary {
  const metricsFor = (set: OrderRow[]) => {
    const total = set.length;
    const completed = set.filter((r) => isCompleted(r.status));
    const cancelled = set.filter((r) => isCancelled(r.status)).length;
    const totalCost = set.reduce((a, r) => a + (r.total_cost || 0), 0);
    const onTime = completed.filter((r) => (r.delay_minutes || 0) <= 0).length;
    return {
      deliveries: total,
      totalCost: round(totalCost, 2),
      onTimeRate: completed.length ? round((onTime / completed.length) * 100, 1) : 0,
      cancellationRate: total ? round((cancelled / total) * 100, 1) : 0,
    };
  };
  const cur = metricsFor(filtered);
  const prev = metricsFor(prevFiltered);
  const delta = (a: number, b: number) => (b === 0 ? (a > 0 ? 100 : 0) : round(((a - b) / b) * 100, 1));
  return {
    current: cur,
    previous: prev,
    deltas: {
      deliveries: delta(cur.deliveries, prev.deliveries),
      totalCost: delta(cur.totalCost, prev.totalCost),
      onTimeRate: round(cur.onTimeRate - prev.onTimeRate, 1),
      cancellationRate: round(cur.cancellationRate - prev.cancellationRate, 1),
    },
    hasPrevious: prevFiltered.length > 0,
  };
}

export function buildDailyComparison(
  filtered: OrderRow[],
  prevFiltered: OrderRow[],
  period: string,
): DailyComparisonPoint[] {
  const days = parseInt(period, 10) || 30;
  const now = new Date();
  const currentStart = startOfDay(subDays(now, days - 1));
  const previousStart = startOfDay(subDays(now, days * 2 - 1));

  const bucket = (set: OrderRow[], windowStart: Date) => {
    const counts = new Array<number>(days).fill(0);
    const costs = new Array<number>(days).fill(0);
    const startMs = windowStart.getTime();
    const dayMs = 24 * 60 * 60 * 1000;
    set.forEach((r) => {
      const idx = Math.floor((new Date(r.created_at).getTime() - startMs) / dayMs);
      if (idx >= 0 && idx < days) {
        counts[idx] += 1;
        costs[idx] += r.total_cost || 0;
      }
    });
    return { counts, costs };
  };

  const cur = bucket(filtered, currentStart);
  const prev = bucket(prevFiltered, previousStart);

  return Array.from({ length: days }, (_, i) => ({
    label: `Dia ${i + 1}`,
    current: cur.counts[i],
    previous: prev.counts[i],
    currentCost: round(cur.costs[i], 2),
    previousCost: round(prev.costs[i], 2),
  }));
}
