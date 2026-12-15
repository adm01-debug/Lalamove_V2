/**
 * Item 840 — posicao real do motorista.
 *
 * Causa da falha: o unico gravador de posicao era o evento
 * `DRIVER_LOCATION_UPDATED` do webhook (`lalamove-webhook/index.ts`), que NAO
 * esta na lista de eventos da Lalamove v3 (`normalize.ts`) e por isso nunca
 * chegou. `getDriver` — a unica chamada da API que devolve `location` do
 * motorista — descartava a coordenada. Resultado: mapa ao vivo, ETA e alertas
 * de motorista parado/desvio rodavam sobre posicao inexistente.
 *
 * Esta funcao grava o que `getDriver` traz na `active_tracking`, que e a tabela
 * que o `route-analyzer` / `job-worker` / `check-driver-alerts` ja leem.
 */
import { logger } from '../_shared/logger.ts';

<<<<<<< HEAD
/**
 * Le `location` do getDriver. A Lalamove manda 0,0 quando nao sabe onde o
 * motorista esta: gravar isso colocaria o pino no Golfo da Guine.
 */
export function lerPosicao(location: unknown): {
  latitude: number | null; longitude: number | null; heading: number | null; speed: number | null;
} {
  const loc = (location ?? {}) as Record<string, unknown>;
  const num = (v: unknown): number | null => {
    const n = Number.parseFloat(String(v));
    return Number.isFinite(n) ? n : null;
  };
  const latitude = num(loc.lat);
  const longitude = num(loc.lng);
  const valido = latitude !== null && longitude !== null && !(latitude === 0 && longitude === 0);
  return {
    latitude: valido ? latitude : null,
    longitude: valido ? longitude : null,
    heading: num(loc.heading),
    speed: num(loc.speed),
  };
}

=======
>>>>>>> 8c65b249 (fix(lalamove-api): posicao real do motorista vinda do getDriver (item 840))
export type PosicaoMotorista = {
  /** UUID do pedido em `lalamove_orders`. */
  orderUuid: string | null;
  /** Id do pedido na Lalamove. Usado para achar o UUID quando `orderUuid` falta. */
  lalamoveOrderId: string;
  driverId: string | null;
  latitude: number | null;
  longitude: number | null;
  heading: number | null;
  speed: number | null;
  source: string;
};

// deno-lint-ignore no-explicit-any
type Db = any;

/**
 * Grava a posicao e devolve `true` quando a `active_tracking` foi atualizada.
 * Sem coordenada valida nada e escrito: sobrescrever a ultima posicao boa com
 * `null` apagaria o rastro do motorista no mapa.
 */
export async function upsertDriverPosition(
  supabase: Db,
  p: PosicaoMotorista,
  agora: Date = new Date(),
): Promise<boolean> {
  if (p.latitude === null || p.longitude === null) return false;

  let orderUuid = p.orderUuid;
  let driverId = p.driverId;

  if (!orderUuid) {
    const { data } = await supabase
      .from('lalamove_orders')
      .select('id, driver_id')
      .eq('lalamove_id', p.lalamoveOrderId)
      .maybeSingle();
    if (!data?.id) return false;
    orderUuid = data.id as string;
    driverId = driverId ?? ((data.driver_id as string | null) ?? null);
  }

  // Rastreio encerrado (pedido entregue/cancelado) nao volta a receber posicao:
  // reabriria o rastreio que `end_order_tracking` acabou de fechar.
  const { data: existente } = await supabase
    .from('active_tracking')
    .select('id, tracking_ended_at')
    .eq('order_id', orderUuid)
    .maybeSingle();
  if (existente?.tracking_ended_at) return false;

  const linha: Record<string, unknown> = {
    order_id: orderUuid,
    driver_id: driverId,
    current_latitude: p.latitude,
    current_longitude: p.longitude,
    last_updated: agora.toISOString(),
    tracking_status: 'ACTIVE',
  };
  if (p.heading !== null) linha.heading = p.heading;
  if (p.speed !== null) linha.speed = p.speed;

  const { error } = existente
    ? await supabase.from('active_tracking').update(linha).eq('id', existente.id)
    : await supabase.from('active_tracking').insert({
        ...linha,
        tracking_started_at: agora.toISOString(),
      });

  if (error) {
    logger.warn(`[driverPosition] ${p.source}: posicao do pedido ${orderUuid} nao gravada: ${String(error.message ?? error)}`);
    return false;
  }
  return true;
}