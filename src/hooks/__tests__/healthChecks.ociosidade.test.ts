import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({
  channels: [] as Array<{ state: string }>,
  cacheStatus: { data: [] as Array<{ view_name: string; is_stale: boolean; last_refresh?: string | null }>, error: null as unknown },
  counts: {} as Record<string, number | null>,
  lastOrderUpdate: null as string | null,
}));

vi.mock('@/integrations/supabase/client', () => {
  const table = (name: string) => {
    const builder: Record<string, unknown> = {};
    const self = () => builder;
    builder.select = self;
    builder.order = self;
    builder.limit = self;
    builder.eq = self;
    builder.maybeSingle = async () =>
      name === 'lalamove_orders'
        ? { data: state.lastOrderUpdate ? { updated_at: state.lastOrderUpdate } : null, error: null }
        : { data: null, error: null };
    builder.then = (resolve: (v: unknown) => unknown) => {
      if (name === 'cache_status') return Promise.resolve(state.cacheStatus).then(resolve);
      return Promise.resolve({ count: state.counts[name] ?? 0, error: null }).then(resolve);
    };
    return builder;
  };
  return {
    supabase: {
      from: (name: string) => table(name),
      getChannels: () => state.channels,
    },
  };
});

import { checkRealtime, checkCache } from '@/hooks/healthChecks';

beforeEach(() => {
  state.channels = [];
  state.cacheStatus = { data: [], error: null };
  state.counts = { lalamove_orders: 0, drivers: 0 };
  state.lastOrderUpdate = null;
});

describe('checkRealtime', () => {
  it('canal aberto mas caído não conta como saudável', async () => {
    state.channels = [{ state: 'joined' }, { state: 'closed' }, { state: 'errored' }];
    const r = await checkRealtime();
    expect(r.status).toBe('ok');
    expect(r.message).toContain('1 de 3');
  });

  it('nenhum canal inscrito fica degradado', async () => {
    state.channels = [{ state: 'closed' }];
    expect((await checkRealtime()).status).toBe('degraded');
  });
});

describe('checkCache', () => {
  it('sistema ocioso não vira degradado quando o cache está atualizado', async () => {
    state.counts = { lalamove_orders: 0, drivers: 0 };
    // último pedido há 3 dias: ociedade real, não defeito
    state.lastOrderUpdate = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
    state.cacheStatus = {
      data: [
        { view_name: 'driver_stats', is_stale: false, last_refresh: new Date().toISOString() },
        { view_name: 'vehicle_telemetry', is_stale: false, last_refresh: new Date().toISOString() },
      ],
      error: null,
    };
    const r = await checkCache();
    expect(r.status).toBe('ok');
  });

  it('view de cache desatualizada deixa degradado', async () => {
    state.cacheStatus = {
      data: [
        { view_name: 'driver_stats', is_stale: true, last_refresh: new Date(Date.now() - 3 * 3600 * 1000).toISOString() },
        { view_name: 'vehicle_telemetry', is_stale: false, last_refresh: new Date().toISOString() },
      ],
      error: null,
    };
    const r = await checkCache();
    expect(r.status).toBe('degraded');
    expect(r.message).toContain('1 de 2');
  });

  it('cache_status sem permissão não passa por saudável', async () => {
    // Sem nenhuma linha legível o painel diria "0 views atualizadas · N registros",
    // o que soa saudável. RLS de cache_refresh_log (admin) é o caso real.
    state.cacheStatus = { data: [], error: null };
    const r = await checkCache();
    expect(r.status).toBe('degraded');
    expect(r.message).toContain('vazio');
  });

  it('perfil sem permissão em cache_refresh_log não acusa cache vencido', async () => {
    // security_invoker + RLS admin: last_refresh vem null e is_stale vem true.
    // Sem refresh conhecido, frescor é desconhecido — não é degradação.
    state.cacheStatus = {
      data: [
        { view_name: 'driver_stats_cache', is_stale: true, last_refresh: null },
        { view_name: 'delivery_metrics_cache', is_stale: true, last_refresh: null },
        { view_name: 'hourly_metrics_cache', is_stale: true, last_refresh: null },
      ],
      error: null,
    };
    const r = await checkCache();
    expect(r.status).toBe('ok');
    expect(r.message).toContain('indisponível para este perfil');
  });});