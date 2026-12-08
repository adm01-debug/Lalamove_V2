import { callGeo, GeoGatewayError } from '@/lib/geo-gateway';
import type { DirectionsResult, GeoAddress, GeoRoute, MapboxFeature } from './types';

// ── API Calls ──

/**
 * Toda chamada passa pelo `geo-gateway` — camada única de acesso a provedor de mapa.
 * O `mapbox-proxy` legado ficou fora de uso: ele falava com o Mapbox direto, sem
 * medição de custo, sem cache e sem respeitar `geo_settings` (docs/planos/
 * PLANO_MAPBOX_100_ETAPAS.md, M1).
 */
export async function geoGateway<T = unknown>(body: Record<string, unknown>): Promise<T> {
  return callGeo<T>(body);
}

/** [lng, lat] → GeoPoint (o gateway trabalha com objeto, a tela com par ordenado) */
export function toPoints(coordinates: [number, number][]): Array<{ lat: number; lng: number }> {
  return coordinates.map(([lng, lat]) => ({ lat, lng }));
}

/** Pares ordenados → origem/paradas/destino, como o contrato `route` exige */
export function toRouteBody(coordinates: [number, number][], profile?: string) {
  const pts = toPoints(coordinates);
  if (pts.length < 2) throw new Error('Rota precisa de pelo menos 2 coordenadas');
  return {
    action: 'route',
    origin: pts[0],
    destination: pts[pts.length - 1],
    waypoints: pts.slice(1, -1),
    alternatives: false,
    ...(profile ? { profile } : {}),
  };
}

// ── Contrato do geo-gateway ──
// Espelha `supabase/functions/geo-gateway/providers/types.ts`. O front não importa a
// edge (Deno) — por isso a duplicação mínima dos campos consumidos aqui.

export const ATTRIBUTION = '© Mapbox © OpenStreetMap';

export function toFeature(a: GeoAddress): MapboxFeature {
  const lng = a.location?.lng ?? 0;
  const lat = a.location?.lat ?? 0;
  const c = a.components;
  return {
    id: a.place_id ?? a.formatted,
    place_name: a.formatted,
    // Mapbox v5: `text` é o nome do lugar (rua/POI) e o número vai em `address`,
    // para o picker mostrar "Rua Augusta" como título e "100" como complemento.
    text: c.street || c.district || c.city || a.formatted,
    ...(c.number ? { address: c.number } : {}),
    center: [lng, lat],
    // `precision` ('exact'/'interpolated') é qualidade do match, não tipo de lugar.
    // O picker filtra/rotula por `place_type`, então derivamos do componente mais forte.
    place_type: [c.street ? 'address' : c.district ? 'neighborhood' : 'place'],
    geometry: { type: 'Point', coordinates: [lng, lat] },
    // IDs no formato do Geocoding v5 (`neighborhood.X`, `place.Y`) — o picker usa
    // o prefixo para agrupar e reagir ao nível escolhido.
    context: [
      { type: 'neighborhood', text: c.district },
      { type: 'place', text: c.city },
      { type: 'region', text: c.state },
      { type: 'postcode', text: c.postal_code },
    ]
      .filter((e): e is { type: string; text: string } => !!e.text)
      .map(({ type, text }) => ({ id: `${type}.${text}`, text })),
    properties: { provider: a.provider, place_id: a.place_id },
  };
}

/**
 * `requested` são as coordenadas pedidas (origem + paradas + destino): a `polyline`
 * devolvida tem centenas de pontos da geometria e não permite recuperar as paradas.
 */
export function toDirectionsResult(
  route: GeoRoute,
  requested: [number, number][] = [],
): DirectionsResult {
  const coordinates = route.polyline.map((p) => [p.lng, p.lat] as [number, number]);
  return {
    routes: [
      {
        distance: route.distance_m,
        duration: route.duration_traffic_s ?? route.duration_s,
        geometry: { type: 'LineString', coordinates },
        legs: route.legs.map((l) => ({ distance: l.distance_m, duration: l.duration_s })),
      },
    ],
    waypoints:
      requested.length > 0
        ? requested.map((location) => ({ name: '', location }))
        : coordinates.length > 0
          ? [coordinates[0], coordinates[coordinates.length - 1]].map((location) => ({
              name: '',
              location,
            }))
          : [],
  };
}

/** 404 (GEO_NOT_FOUND) é "nenhum resultado", não erro: as telas mostram estado vazio. */
export function isNotFound(e: unknown): boolean {
  // `callGeo` normaliza para GeoGatewayError, mas o `code` só vem do corpo da edge;
  // quando ela responde sem corpo JSON o sinal sobra na mensagem.
  if (e instanceof GeoGatewayError) {
    if (e.isNotFound) return true;
    return /GEO_NOT_FOUND|não encontrado|not found/i.test(e.message);
  }
  const msg = (e as { message?: string; context?: { status?: number } })?.message ?? '';
  return (
    /GEO_NOT_FOUND|não encontrado|not found/i.test(msg) ||
    (e as { context?: { status?: number } })?.context?.status === 404
  );
}
