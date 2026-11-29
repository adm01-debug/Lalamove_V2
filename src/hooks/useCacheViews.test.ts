import { describe, it, expect } from 'vitest';
import { toCacheViews, type CacheStats } from '@/hooks/useCacheViews';

const base: Omit<CacheStats, 'view_name' | 'status'> = {
  last_refresh: '2026-11-29T09:00:00Z',
  refresh_duration_ms: 120,
  row_count: 42,
  is_stale: false,
};

describe('toCacheViews', () => {
  it('mantem as views com falha na lista, para o operador ver e poder atualizar', () => {
    const stats: CacheStats[] = [
      { ...base, view_name: 'driver_stats_cache', status: 'success' },
      { ...base, view_name: 'delivery_metrics_cache', status: 'failed' },
    ];
    const views = toCacheViews(stats);
    expect(views.map(v => v.view_name)).toEqual([
      'driver_stats_cache',
      'delivery_metrics_cache',
    ]);
    expect(views[1].refresh_status).toBe('failed');
  });

  it('mantem a view que nunca foi atualizada', () => {
    const views = toCacheViews([
      { ...base, view_name: 'hourly_metrics_cache', status: 'never_refreshed', last_refresh: null },
    ]);
    expect(views).toHaveLength(1);
    expect(views[0].last_refresh).toBe('');
  });

  it('marca desatualizada quando is_stale, mesmo com status success', () => {
    const views = toCacheViews([
      { ...base, view_name: 'x', status: 'success', is_stale: true },
    ]);
    expect(views[0].refresh_status).toBe('stale');
  });

  it('devolve lista vazia sem stats', () => {
    expect(toCacheViews(undefined)).toEqual([]);
    expect(toCacheViews(null)).toEqual([]);
  });
});