import { supabase } from '@/integrations/supabase/client';
import type { ComparisonSummary, PerformanceSummary } from './tipos';

/**
 * Item 358: os cards de topo dos Relatorios Avancados vinham de medias feitas no
 * navegador sobre todas as linhas do periodo. Com volume, baixar o periodo
 * inteiro so para produzir dez numeros e caro e lento.
 *
 * `get_performance_por_periodo` (migration 20261231160000) devolve os mesmos
 * numeros no banco, com as regras de `onTimeRate.ts`, `deliveryDuration.ts` e
 * `isCompleted`/`isCancelled` — a prova em Postgres comparou os dois caminhos.
 */
interface LinhaDePerformance {
  total: number | string;
  completed: number | string;
  cancelled: number | string;
  measured: number | string;
  on_time: number | string;
  avg_duration_minutes: number | string | null;
  avg_delay_minutes: number | string | null;
  total_cost: number | string | null;
  pod_required: number | string;
  pod_received: number | string;
}

const VAZIO: LinhaDePerformance = {
  total: 0, completed: 0, cancelled: 0, measured: 0, on_time: 0,
  avg_duration_minutes: 0, avg_delay_minutes: 0, total_cost: 0,
  pod_required: 0, pod_received: 0,
};

const num = (v: unknown): number => {
  if (v === null || v === undefined) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const round = (v: number, casas = 1): number => {
  const f = 10 ** casas;
  return Math.round(v * f) / f;
};

/** Números crus do período: o card e a comparação precisam de coisas diferentes. */
export interface MetricasDoPeriodo {
  performance: PerformanceSummary;
  totalCusto: number;
}

function paraMetricas(l: LinhaDePerformance): MetricasDoPeriodo {
  const total = num(l.total);
  const completed = num(l.completed);
  const cancelled = num(l.cancelled);
  const measured = num(l.measured);
  const podRequired = num(l.pod_required);
  return {
    totalCusto: round(num(l.total_cost), 2),
    performance: {
      total,
      completed,
      cancelled,
      completionRate: total ? round((completed / total) * 100) : 0,
      cancellationRate: total ? round((cancelled / total) * 100) : 0,
      avgDuration: round(num(l.avg_duration_minutes), 0),
      avgDelay: round(num(l.avg_delay_minutes), 0),
      // Sem pedido mensurável a taxa é 0, igual ao caminho antigo (`rate ?? 0`).
      onTimeRate: measured ? round((num(l.on_time) / measured) * 100) : 0,
      podComplianceRate: podRequired ? round((num(l.pod_received) / podRequired) * 100) : 0,
    },
  };
}

const delta = (a: number, b: number) => (b === 0 ? (a > 0 ? 100 : 0) : round(((a - b) / b) * 100));

function paraComparison(cur: MetricasDoPeriodo, prev: MetricasDoPeriodo | null): ComparisonSummary {
  const anterior = prev?.performance ?? paraMetricas(VAZIO).performance;
  const custoAnterior = prev?.totalCusto ?? 0;
  return {
    current: {
      deliveries: cur.performance.total,
      totalCost: cur.totalCusto,
      onTimeRate: cur.performance.onTimeRate,
      cancellationRate: cur.performance.cancellationRate,
    },
    previous: {
      deliveries: anterior.total,
      totalCost: custoAnterior,
      onTimeRate: anterior.onTimeRate,
      cancellationRate: anterior.cancellationRate,
    },
    deltas: {
      deliveries: delta(cur.performance.total, anterior.total),
      totalCost: delta(cur.totalCusto, custoAnterior),
      onTimeRate: round(cur.performance.onTimeRate - anterior.onTimeRate),
      cancellationRate: round(cur.performance.cancellationRate - anterior.cancellationRate),
    },
    hasPrevious: (prev?.performance.total ?? 0) > 0,
  };
}

async function buscar(fromISO: string, toISO: string): Promise<MetricasDoPeriodo> {
  const { data, error } = await supabase.rpc('get_performance_por_periodo', {
    p_from: fromISO,
    p_to: toISO,
  });
  if (error) throw error;
  const linha = (Array.isArray(data) ? data[0] : data) as LinhaDePerformance | null | undefined;
  return paraMetricas(linha ?? VAZIO);
}

/**
 * Período atual + janela anterior. Falha na janela anterior não derruba o
 * relatório principal — devolve `hasPrevious: false`, como o caminho antigo.
 */
export async function fetchPerformance(
  atual: { fromISO: string; toISO: string },
  anterior: { fromISO: string; toISO: string },
): Promise<{ performance: PerformanceSummary; comparison: ComparisonSummary }> {
  const [cur, prev] = await Promise.all([
    buscar(atual.fromISO, atual.toISO),
    buscar(anterior.fromISO, anterior.toISO).catch(() => null),
  ]);
  return { performance: cur.performance, comparison: paraComparison(cur, prev) };
}

export { paraMetricas, paraComparison };
