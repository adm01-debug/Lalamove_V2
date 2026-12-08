import type { Map as MapboxMap, Marker } from 'mapbox-gl';

/**
 * `active_tracking.expected_route` é `jsonb`: chega como `[{lat,lng},...]` quando o job
 * `route_plan` já rodou, mas pode ser `null` ou qualquer JSON. Devolve a polyline só
 * quando há pelo menos 2 pontos numéricos válidos.
 */
export function parseExpectedRoute(value: unknown): Array<{ lat: number; lng: number }> | null {
  if (!Array.isArray(value) || value.length < 2) return null;
  const points: Array<{ lat: number; lng: number }> = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') return null;
    const { lat, lng } = item as { lat?: unknown; lng?: unknown };
    if (typeof lat !== 'number' || typeof lng !== 'number') return null;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    points.push({ lat, lng });
  }
  return points;
}

/** Subconjunto mínimo de `Map` usado na limpeza de camadas de rota. */
export interface LayerRemover {
  getLayer(id: string): unknown;
  removeLayer(id: string): unknown;
  getSource(id: string): unknown;
  removeSource(id: string): unknown;
}

/**
 * Etapa 152 / M-070: o traçado de um pedido encerrado continuava no mapa depois de o
 * marcador sair. A camada e a source têm o MESMO id, e o Mapbox recusa remover a source
 * antes da camada — a ordem aqui é obrigatória. A camada vai primeiro, sempre.
 */
export function removeRouteLayer(map: LayerRemover | null | undefined, sourceId: string): boolean {
  if (!map) return false;
  try {
    if (map.getLayer(sourceId)) map.removeLayer(sourceId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
    return true;
  } catch {
    // Estilo trocando/removido no meio do turno: a camada some junto com o estilo.
    return false;
  }
}

/** Remove um marcador avulso por id (pino de coleta/entrega/parado órfão). */
export function removeMarker(
  markers: Map<string, Marker | { remove(): void }>,
  id: string,
): boolean {
  const marker = markers.get(id);
  if (!marker) return false;
  marker.remove();
  markers.delete(id);
  return true;
}

/** Remove os pinos derivados de um pedido que saiu do rastreamento. */
export function removePointMarkersFor(
  markers: Map<string, Marker | { remove(): void }>,
  trackingId: string,
): number {
  let removed = 0;
  for (const suffix of ['pickup', 'delivery'] as const) {
    if (removeMarker(markers, `${trackingId}-${suffix}`)) removed += 1;
  }
  if (removeMarker(markers, `stopped-${trackingId}`)) removed += 1;
  return removed;
}

/**
 * Um mapa recriado (StrictMode, troca de estilo, remount) pode deixar referências
 * vivas a instâncias já destruídas. `Marker.addTo()` estoura `appendChild` de
 * `undefined` nesse caso, porque `getCanvas()`/container do mapa removido vira
 * `undefined`. Só operamos quando a instância ainda tem canvas utilizável.
 */
export function isLiveMap(map: MapboxMap | null | undefined): map is MapboxMap {
  if (!map) return false;
  try {
    return !!map.getCanvas?.() && !!map.getContainer?.();
  } catch {
    return false;
  }
}

/** Distancia (em graus) a partir da qual a posicao e considerada chegada ao alvo. */
