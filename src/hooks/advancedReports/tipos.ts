import type { Coord } from '@/hooks/useRegionResolver';

/**
 * Filtros avançados aplicáveis ao histórico de entregas.
 * Campos vazios/`all` são tratados como "sem filtro".
 */
export interface AdvancedReportFilters {
  period: string;
  status: string;
  vehicleType: string;
  costCenter: string;
  department: string;
  driver: string;
  urgency: 'all' | 'urgent' | 'normal';
  search: string;
  /** Custo mínimo (string vazia = sem filtro). */
  costMin: string;
  /** Custo máximo (string vazia = sem filtro). */
  costMax: string;
}

export const DEFAULT_FILTERS: AdvancedReportFilters = {
  period: '30',
  status: 'all',
  vehicleType: 'all',
  costCenter: 'all',
  department: 'all',
  driver: 'all',
  urgency: 'all',
  search: '',
  costMin: '',
  costMax: '',
};

/** Linha normalizada de pedido usada internamente pelos agregadores. */
export interface OrderRow {
  id: string;
  status: string;
  vehicle_type: string | null;
  total_cost: number | null;
  currency: string | null;
  cost_center: string | null;
  department: string | null;
  is_urgent: boolean | null;
  distance_meters: number | null;
  delay_minutes: number | null;
  duration_minutes: number | null;
  pod_received: boolean | null;
  requires_pod: boolean | null;
  delivery_address: string | null;
  delivery_latitude: number | null;
  delivery_longitude: number | null;
  pickup_address: string | null;
  customer_name: string | null;
  internal_order_id: string | null;
  lalamove_id: string | null;
  created_at: string;
  driver: { name: string | null } | null;
}

export interface CostSummary {
  totalCost: number;
  avgCost: number;
  costPerKm: number;
  currency: string;
  byGroup: { label: string; count: number; total: number; avg: number; percentage: number }[];
}

export interface PerformanceSummary {
  total: number;
  completed: number;
  cancelled: number;
  completionRate: number;
  cancellationRate: number;
  avgDuration: number;
  avgDelay: number;
  onTimeRate: number;
  podComplianceRate: number;
}

export interface GeoRow {
  region: string;
  count: number;
  totalCost: number;
  avgDistanceKm: number;
  avgDelay: number;
  onTimeRate: number;
  /** `region` saiu do endereço digitado (nenhum pedido do grupo tem região geocodificada). */
  doEndereco?: boolean;
}

/** Ponto de entrega com métricas para ponderar o heatmap geográfico. */
export interface WeightedGeoPoint extends Coord {
  /** Custo total da entrega (para peso "custo"). */
  cost: number;
  /** Atraso em minutos, nunca negativo (para peso "atraso"). */
  delay: number;
}

export interface DailyPoint {
  date: string;
  deliveries: number;
  cost: number;
  avgDelay: number;
}

/**
 * Ponto de série sobreposta: alinha o período atual e o anterior pelo
 * mesmo deslocamento relativo (Dia 1..N), permitindo comparação visual.
 */
export interface DailyComparisonPoint {
  /** Rótulo relativo do dia (ex.: "Dia 1"). */
  label: string;
  /** Entregas no período atual. */
  current: number;
  /** Entregas no período anterior (mesmo deslocamento). */
  previous: number;
  /** Custo no período atual. */
  currentCost: number;
  /** Custo no período anterior. */
  previousCost: number;
}

export interface ComparisonMetrics {
  deliveries: number;
  totalCost: number;
  onTimeRate: number;
  cancellationRate: number;
}

export interface ComparisonSummary {
  current: ComparisonMetrics;
  previous: ComparisonMetrics;
  /** Variação percentual (deliveries/totalCost) ou em pontos (rates). */
  deltas: ComparisonMetrics;
  hasPrevious: boolean;
}

/** Opções de filtro derivadas do universo do período. */
export interface FilterOptions {
  costCenters: string[];
  departments: string[];
  statuses: string[];
  vehicles: string[];
  drivers: string[];
}

export const round = (n: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};

/**
 * Extrai uma "região" legível do endereço de entrega.
 * Endereços brasileiros costumam ter partes separadas por vírgula; usamos
 * o penúltimo segmento (normalmente bairro/cidade) como aproximação estável.
 */
export function extractRegion(address: string | null): string {
  if (!address) return 'Sem endereço';
  const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return 'Sem endereço';
  // Remove CEP e país no final quando presentes.
  const cleaned = parts.filter((p) => !/^\d{5}-?\d{3}$/.test(p) && !/^brasil$/i.test(p));
  const source = cleaned.length ? cleaned : parts;
  return source[source.length - 1] || source[0] || 'Sem endereço';
}

export const isCompleted = (s: string) => s === 'COMPLETED';
export const isCancelled = (s: string) => s === 'CANCELLED' || s === 'REJECTED' || s === 'EXPIRED';

export const ORDER_SELECT =
  'id,status,vehicle_type,total_cost,currency,cost_center,department,is_urgent,distance_meters,delay_minutes,duration_minutes,pod_received,requires_pod,delivery_address,delivery_latitude,delivery_longitude,pickup_address,customer_name,internal_order_id,lalamove_id,created_at,driver:drivers(name)';

/** Limite maximo de linhas que o PostgREST devolve quando a consulta nao pede `.range()`. */
export const PAGE_SIZE = 1000;
/** Teto de lotes para nao travar a aba num volume absurdo (mesmo criterio da exportacao de pedidos). */
export const MAX_PAGES = 20;
