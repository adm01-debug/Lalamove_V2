import { logger } from '@/utils/logger';
import { supabase } from '@/integrations/supabase/client';

export type HealthStatus = 'ok' | 'degraded' | 'down' | 'unknown';

export interface ComponentHealth {
  status: HealthStatus;
  latency?: number;
  message?: string;
  lastChecked: string;
}

export interface ExternalAPIHealth {
  lalamove: ComponentHealth;
  cadastrosExternos: ComponentHealth;
  evolutionApi: ComponentHealth;
  mapbox: ComponentHealth;
}

export interface SystemHealth {
  overall: HealthStatus;
  frontend: ComponentHealth;
  database: ComponentHealth;
  edgeFunctions: ComponentHealth;
  realtime: ComponentHealth;
  externalAPIs: ExternalAPIHealth;
  cache: ComponentHealth;
  queue: ComponentHealth;
}

// FE-093: sonda de edge e de API de terceiro custa requisicao paga e conta no
// rate limit do provedor. O painel de saude refaz a rodada a cada minuto; sem
// memoria, uma aba deixada aberta vira milhares de probes por dia (Lalamove tem
// limite de chamadas). Resultado bom vale 5 min; resultado ruim vale 1 min para
// a recuperacao aparecer no ciclo seguinte.
const SONDA_TTL_BOM_MS = 5 * 60 * 1000;
const SONDA_TTL_RUIM_MS = 60 * 1000;

interface SondaGuardada {
  em: number;
  ttlMs: number;
  valor: ComponentHealth;
}

const sondas = new Map<string, SondaGuardada>();

export async function comCacheDeSonda(
  chave: string,
  sonda: () => Promise<ComponentHealth>,
): Promise<ComponentHealth> {
  const agora = Date.now();
  const guardada = sondas.get(chave);
  if (guardada && agora - guardada.em < guardada.ttlMs) return guardada.valor;

  const valor = await sonda();
  const boa = valor.status === 'ok' || valor.status === 'degraded';
  sondas.set(chave, { em: Date.now(), ttlMs: boa ? SONDA_TTL_BOM_MS : SONDA_TTL_RUIM_MS, valor });
  return valor;
}

export function esquecerSondas(): void {
  sondas.clear();
}

export async function checkDatabase(): Promise<ComponentHealth> {
  const startTime = performance.now();
  try {
    const { error } = await supabase.from('drivers').select('id').limit(1);
    const latency = performance.now() - startTime;
    if (error) {
      logger.error('Database health check failed', error.message);
      return { status: 'down', latency, message: error.message, lastChecked: new Date().toISOString() };
    }
    return { status: latency > 1000 ? 'degraded' : 'ok', latency, lastChecked: new Date().toISOString() };
  } catch (error) {
    return { status: 'down', message: error instanceof Error ? error.message : 'Unknown error', lastChecked: new Date().toISOString() };
  }
}

export async function checkEdgeFunctions(): Promise<ComponentHealth> {
  const startTime = performance.now();
  try {
    const { error } = await supabase.functions.invoke('get-mapbox-token', { body: { healthCheck: true } });
    const latency = performance.now() - startTime;
    if (error) {
      return { status: 'down', latency, message: error.message, lastChecked: new Date().toISOString() };
    }
    return { status: latency > 2000 ? 'degraded' : 'ok', latency, lastChecked: new Date().toISOString() };
  } catch (error) {
    return { status: 'down', message: error instanceof Error ? error.message : 'Unknown error', lastChecked: new Date().toISOString() };
  }
}

export async function checkRealtime(): Promise<ComponentHealth> {
  try {
    const channels = supabase.getChannels();
    // Estar inscrito != assinatura viva: canal criado cujo socket caiu tem
    // state 'closed'/'errored' e continua em getChannels().
    const joinedChannels = channels.filter((channel) => channel.state === 'joined');
    return {
      status: joinedChannels.length > 0 ? 'ok' : 'degraded',
      message: joinedChannels.length > 0
        ? `${joinedChannels.length} de ${channels.length} canais conectados`
        : `Nenhum canal conectado (${channels.length} aberto(s))`,
      lastChecked: new Date().toISOString(),
    };
  } catch (error) {
    return { status: 'down', message: error instanceof Error ? error.message : 'Unknown error', lastChecked: new Date().toISOString() };
  }
}

export async function checkCache(): Promise<ComponentHealth> {
  const startTime = performance.now();
  try {
    const { count: ordersCount, error: ordersError } = await supabase.from('lalamove_orders').select('*', { count: 'exact', head: true });
    const { count: driversCount, error: driversError } = await supabase.from('drivers').select('*', { count: 'exact', head: true });
    const latency = performance.now() - startTime;
    if (ordersError || driversError) {
      return { status: 'degraded', latency, message: 'Some tables unreachable', lastChecked: new Date().toISOString() };
    }
    // Frescor do cache = idade da materialized view (view cache_status.is_stale).
    // Ociedade não é defeito: sem pedido novo nos últimos minutos, o cache está
    // correto, e medir por updated_at do último pedido acusava degradação falsa.
    const { data: cacheStatus, error: cacheError } = await supabase
      .from('cache_status')
      .select('view_name, is_stale, last_refresh');
    if (cacheError) {
      return { status: 'degraded', latency, message: 'Status do cache indisponível', lastChecked: new Date().toISOString() };
    }
    const views = cacheStatus || [];
    if (views.length === 0) {
      // cache_status tem 3 linhas fixas; lista vazia = RLS bloqueou (só admin lê
      // cache_refresh_log) ou a view sumiu. Sem linha, "0 views atualizadas" mentiria.
      return { status: 'degraded', latency, message: 'Status do cache vazio — sem permissão ou view ausente', lastChecked: new Date().toISOString() };
    }
    // security_invoker: sem permissão em cache_refresh_log o join vem nulo e
    // is_stale vira true. Frescor desconhecido não é frescor vencido.
    const conhecidas = views.filter((view) => view.last_refresh != null);
    if (conhecidas.length === 0) {
      return { status: 'ok', latency, message: `Frescor do cache indisponível para este perfil · ${(ordersCount || 0) + (driversCount || 0)} registros`, lastChecked: new Date().toISOString() };
    }
    const staleViews = conhecidas.filter((view) => view.is_stale);
    return {
      status: staleViews.length > 0 ? 'degraded' : 'ok',
      latency,
      message: staleViews.length > 0
        ? `${staleViews.length} de ${conhecidas.length} views de cache desatualizadas`
        : `${conhecidas.length} views de cache atualizadas · ${(ordersCount || 0) + (driversCount || 0)} registros`,
      lastChecked: new Date().toISOString(),
    };
  } catch (error) {
    return { status: 'down', message: error instanceof Error ? error.message : 'Unknown error', lastChecked: new Date().toISOString() };
  }
}

export async function checkQueue(): Promise<ComponentHealth> {
  const startTime = performance.now();
  try {
    const { count: pendingWebhooks, error: webhooksError } = await supabase.from('webhook_events').select('*', { count: 'exact', head: true }).eq('processed', false);
    const { count: pendingSyncs, error: syncsError } = await supabase.from('bitrix24_sync').select('*', { count: 'exact', head: true }).eq('sync_status', 'pending');
    const latency = performance.now() - startTime;
    if (webhooksError || syncsError) {
      return { status: 'degraded', latency, message: 'Unable to check queue status', lastChecked: new Date().toISOString() };
    }
    const totalPending = (pendingWebhooks || 0) + (pendingSyncs || 0);
    let status: HealthStatus = 'ok';
    let message = `${totalPending} jobs pendentes`;
    if (totalPending > 100) {
      status = 'down';
      message = `Fila congestionada: ${totalPending} jobs`;
    } else if (totalPending > 50) {
      status = 'degraded';
      message = `Alto número de jobs pendentes: ${totalPending}`;
    }
    return { status, latency, message, lastChecked: new Date().toISOString() };
  } catch (error) {
    return { status: 'down', message: error instanceof Error ? error.message : 'Unknown error', lastChecked: new Date().toISOString() };
  }
}

async function checkExternalAPI(service: string): Promise<ComponentHealth> {
  const startTime = performance.now();
  try {
    const { data, error } = await supabase.functions.invoke('check-external-api', { body: { service } });
    const latency = performance.now() - startTime;
    if (error) {
      return { status: 'down', latency, message: error.message, lastChecked: new Date().toISOString() };
    }
    return { status: data?.status || 'unknown', latency, message: data?.message, lastChecked: new Date().toISOString() };
  } catch (error) {
    return { status: 'unknown', message: 'Unable to check', lastChecked: new Date().toISOString() };
  }
}

export const checkLalamoveAPI = () => checkExternalAPI('lalamove');
export const checkCadastrosExternosAPI = () => checkExternalAPI('cadastros-externos');
export const checkEvolutionAPI = () => checkExternalAPI('evolution');
export const checkMapboxAPI = () => checkExternalAPI('mapbox');

export function getOverallStatus(health: Omit<SystemHealth, 'overall'>): HealthStatus {
  const statuses: HealthStatus[] = [
    health.frontend.status, health.database.status, health.edgeFunctions.status,
    health.realtime.status, health.cache.status, health.queue.status,
    health.externalAPIs.lalamove.status, health.externalAPIs.cadastrosExternos.status,
    health.externalAPIs.evolutionApi.status, health.externalAPIs.mapbox.status,
  ];
  if (health.database.status === 'down' || health.edgeFunctions.status === 'down') return 'down';
  if (statuses.includes('degraded')) return 'degraded';
  if (statuses.includes('down')) return 'degraded';
  return 'ok';
}
