import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface RateLimitRow {
  id: string;
  endpoint: string;
  method: string;
  status: number;
  attempts: number;
  limit_total: number | null;
  limit_remaining: number | null;
  limit_reset_at: string | null;
  usage_ratio: number | null;
  request_id: string | null;
  created_at: string;
}

export interface EndpointStat {
  endpoint: string;
  method: string;
  calls: number;
  errors: number;
  avgUsageRatio: number;
  minRemaining: number | null;
  lastCall: string;
}

export interface QuotaSummary {
  totalCalls: number;
  criticalCalls: number;
  errorCalls: number;
  currentRemaining: number | null;
  currentLimit: number | null;
  latestResetAt: string | null;
}

interface UseLalamoveQuotaResult {
  rows: RateLimitRow[];
  summary: QuotaSummary;
  endpoints: EndpointStat[];
  timeline: Array<{ time: string; usage: number; remaining: number | null }>;
  /** true quando a janela tem mais linhas do que a amostra carregada. */
  isSampleTruncated: boolean;
  isLoading: boolean;
  error: Error | null;
}

const HOURS_LOOKBACK = 24;
const SAMPLE_LIMIT = 2000;

interface QuotaResult {
  counts: QuotaCounts;
  rows: RateLimitRow[];
}

interface QuotaCounts {
  totalCalls: number;
  criticalCalls: number;
  errorCalls: number;
}

/** Conta a janela inteira no banco; a amostra serve só para detalhe e timeline. */
async function fetchCounts(since: string): Promise<QuotaCounts> {
  const [total, critical, errors] = await Promise.all([
    supabase
      .from('lalamove_rate_limits')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', since),
    supabase
      .from('lalamove_rate_limits')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', since)
      .not('limit_remaining', 'is', null)
      .lte('limit_remaining', 10),
    supabase
      .from('lalamove_rate_limits')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', since)
      .gte('status', 400),
  ]);
  const failure = total.error ?? critical.error ?? errors.error;
  if (failure) throw failure;
  return {
    totalCalls: total.count ?? 0,
    criticalCalls: critical.count ?? 0,
    errorCalls: errors.count ?? 0,
  };
}

export function useLalamoveQuota(): UseLalamoveQuotaResult {
  const { data, isLoading, error } = useQuery({
    queryKey: ['lalamove-quota', HOURS_LOOKBACK],
    queryFn: async (): Promise<QuotaResult> => {
      const since = new Date(Date.now() - HOURS_LOOKBACK * 3600 * 1000).toISOString();
      const [counts, sample] = await Promise.all([
        fetchCounts(since),
        supabase
          .from('lalamove_rate_limits')
          .select('attempts,created_at,endpoint,id,limit_remaining,limit_reset_at,limit_total,method,raw_headers,request_id,status,usage_ratio')
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(SAMPLE_LIMIT),
      ]);
      if (sample.error) throw sample.error;
      return { counts, rows: (sample.data ?? []) as RateLimitRow[] };
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    staleTime: 15_000,
  });

  const rows = data?.rows ?? [];
  const counts = data?.counts;

  const summary: QuotaSummary = (() => {
    const totalCalls = counts?.totalCalls ?? rows.length;
    const criticalCalls = counts?.criticalCalls ?? 0;
    const errorCalls = counts?.errorCalls ?? 0;
    const latest = rows[0];
    return {
      totalCalls,
      criticalCalls,
      errorCalls,
      currentRemaining: latest?.limit_remaining ?? null,
      currentLimit: latest?.limit_total ?? null,
      latestResetAt: latest?.limit_reset_at ?? null,
    };
  })();

  const endpoints: EndpointStat[] = (() => {
    const grouped = new Map<string, RateLimitRow[]>();
    for (const r of rows) {
      const key = `${r.method} ${r.endpoint}`;
      const list = grouped.get(key) ?? [];
      list.push(r);
      grouped.set(key, list);
    }
    return Array.from(grouped.entries())
      .map(([key, list]) => {
        const [method, endpoint] = key.split(' ');
        const ratios = list
          .map((r) => r.usage_ratio)
          .filter((r): r is number => r !== null);
        const remainings = list
          .map((r) => r.limit_remaining)
          .filter((r): r is number => r !== null);
        return {
          endpoint,
          method,
          calls: list.length,
          errors: list.filter((r) => r.status >= 400).length,
          // O banco guarda `usage_ratio` como fracao 0-1 (e o que a trigger
          // notify_lalamove_quota_low compara com 0.95); a tela mostra %. Etapa 095.
          avgUsageRatio: ratios.length
            ? Number(((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100).toFixed(1))
            : 0,
          minRemaining: remainings.length ? Math.min(...remainings) : null,
          lastCall: list[0].created_at,
        };
      })
      .sort((a, b) => b.calls - a.calls);
  })();

  const timeline = (() => {
    // Bucket por hora (últimas 24h)
    const buckets = new Map<string, { usages: number[]; remainings: number[] }>();
    for (const r of rows) {
      const bucket = new Date(r.created_at);
      bucket.setMinutes(0, 0, 0);
      const key = bucket.toISOString();
      const entry = buckets.get(key) ?? { usages: [], remainings: [] };
      if (r.usage_ratio !== null) entry.usages.push(r.usage_ratio);
      if (r.limit_remaining !== null) entry.remainings.push(r.limit_remaining);
      buckets.set(key, entry);
    }
    return Array.from(buckets.entries())
      .map(([time, { usages, remainings }]) => ({
        time,
        usage: usages.length
          ? Number(((usages.reduce((a, b) => a + b, 0) / usages.length) * 100).toFixed(1))
          : 0,
        remaining: remainings.length ? Math.min(...remainings) : null,
      }))
      .sort((a, b) => a.time.localeCompare(b.time));
  })();

  return {
    rows,
    summary,
    endpoints,
    timeline,
    isSampleTruncated: summary.totalCalls > rows.length,
    isLoading,
    error: (error as Error) ?? null,
  };
}
