import { useCallback, useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import { getDirections } from '@/hooks/useMapbox';
import { statusColorCss as statusHsl } from '@/lib/statusPalette';
import { vehicleColors } from '../types';
import {
  createDriverMarkerElement,
  createDriverPopup,
  criarConteudoDriverPopup,
  createPickupMarkerElement,
  createDeliveryMarkerElement,
  createStoppedMarkerElement,
  createClusterMarkerElement,
  type MarkerDensity,
} from '../markerFactories';
import type { TrackingData } from './useTrackingData';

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

/** Subconjunto mínimo de `mapboxgl.Map` usado na limpeza de camadas de rota. */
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
  markers: Map<string, mapboxgl.Marker | { remove(): void }>,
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
  markers: Map<string, mapboxgl.Marker | { remove(): void }>,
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
function isLiveMap(map: mapboxgl.Map | null | undefined): map is mapboxgl.Map {
  if (!map) return false;
  try {
    return !!map.getCanvas?.() && !!map.getContainer?.();
  } catch {
    return false;
  }
}

/** Distancia (em graus) a partir da qual a posicao e considerada chegada ao alvo. */
const LERP_LIMIAR_GRAUS = 1e-6;

interface UseMapMarkersParams {
  /** Ref da instância ativa do Mapbox. Pode conter `null` durante remount. */
  mapRef: React.MutableRefObject<mapboxgl.Map | null>;
  loading: boolean;
  trackingData: TrackingData[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  focusMode: boolean;
  markerDensity: MarkerDensity;
  isFarZoom: boolean;
  isVeryFarZoom: boolean;
  veryFarZoomThreshold: number;
  offRouteAlerts: Set<string>;
  stoppedAlerts: Map<string, number>;
  stoppedThreshold: number;
}

interface UseMapMarkersResult {
  /**
   * Destroi todos os markers e limpa refs internas. Deve ser invocada no
   * cleanup do `useEffect` que instancia o `mapboxgl.Map`, garantindo que
   * uma nova instância (ex.: troca de estilo) comece com estado limpo.
   */
  resetMarkers: () => void;
  /** Alterna a exibição do popup do marker do motorista `id`, quando existir. */
  togglePopup: (id: string) => void;
}

/**
 * Encapsula o ciclo de vida dos marcadores do LiveMap: motoristas, coleta,
 * entrega, marcadores de "parado", rotas e clustering em zoom afastado.
 *
 * Responsabilidades:
 * - Animação suave (LERP 5%) da posição dos motoristas.
 * - Reconciliação idempotente entre `trackingData` e os markers ativos.
 * - Clustering por grade em zoom muito afastado (`isVeryFarZoom`).
 * - Cleanup completo via `resetMarkers` para trocas de estilo do mapa.
 */
export function useMapMarkers(params: UseMapMarkersParams): UseMapMarkersResult {
  const {
    mapRef,
    loading,
    trackingData,
    selectedId,
    onSelect,
    focusMode,
    markerDensity,
    isFarZoom,
    isVeryFarZoom,
    veryFarZoomThreshold,
    offRouteAlerts,
    stoppedAlerts,
    stoppedThreshold,
  } = params;

  const driverMarkers = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const markerPositions = useRef<Map<string, { current: [number, number]; target: [number, number] }>>(new Map());
  const pointMarkers = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const clusterMarkers = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const routeLines = useRef<Set<string>>(new Set());
  const animationFrameRef = useRef<number | null>(null);

  const resetMarkers = useCallback(() => {
    driverMarkers.current.forEach(m => m.remove());
    driverMarkers.current.clear();
    markerPositions.current.clear();
    pointMarkers.current.forEach(m => m.remove());
    pointMarkers.current.clear();
    clusterMarkers.current.forEach(m => m.remove());
    clusterMarkers.current.clear();
    routeLines.current.clear();
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  const togglePopup = useCallback((id: string) => {
    driverMarkers.current.get(id)?.togglePopup();
  }, []);


  // Animation loop — interpolação linear suave entre posição atual e target.
  //
  // Etapa 228: o loop rodava a 60 fps enquanto a tela do mapa estivesse montada, mexendo
  // no DOM de todo motorista mesmo sem ninguem se mover (a LERP de 5% se aproxima do alvo
  // mas nunca o alcanca) e mesmo sem nenhum motorista. Agora ele para quando todas as
  // posicoes chegaram perto do alvo (ou quando nao ha nenhum marker) e e religado pela
  // reconciliacao quando algum `target` muda. O criterio de parada e por proximidade, nao
  // desligar a animacao: e ela que evita o teletransporte entre leituras de 5 s.
  const pararAnimacao = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  const iniciarAnimacao = useCallback(() => {
    if (animationFrameRef.current !== null) return;
    const animate = () => {
      let algoEmMovimento = false;
      if (mapRef.current) {
        markerPositions.current.forEach((pos, id) => {
          const marker = driverMarkers.current.get(id);
          if (!marker) return;
          const dx = pos.target[0] - pos.current[0];
          const dy = pos.target[1] - pos.current[1];
          if (Math.abs(dx) < LERP_LIMIAR_GRAUS && Math.abs(dy) < LERP_LIMIAR_GRAUS) {
            if (pos.current[0] !== pos.target[0] || pos.current[1] !== pos.target[1]) {
              pos.current = pos.target;
              marker.setLngLat(pos.current);
            }
            return;
          }
          algoEmMovimento = true;
          const lerpFactor = 0.05;
          pos.current = [pos.current[0] + dx * lerpFactor, pos.current[1] + dy * lerpFactor];
          marker.setLngLat(pos.current);
        });
      }
      // Sem marker (inclusive com provedor Google, onde nao ha Mapbox) nao ha o que animar.
      animationFrameRef.current = algoEmMovimento ? requestAnimationFrame(animate) : null;
    };
    animationFrameRef.current = requestAnimationFrame(animate);
  }, [mapRef]);

  useEffect(() => {
    iniciarAnimacao();
    return pararAnimacao;
  }, [iniciarAnimacao, pararAnimacao]);

  // Reconciliação de markers, rotas e stops.
  useEffect(() => {
    const map = mapRef.current;
    if (!isLiveMap(map) || loading) return;

    const currentIds = new Set(trackingData.map(t => t.id));
    const effectiveDensity: MarkerDensity = isFarZoom ? 'compact' : markerDensity;

    driverMarkers.current.forEach((marker, id) => {
      if (!currentIds.has(id)) {
        marker.remove();
        driverMarkers.current.delete(id);
        markerPositions.current.delete(id);
        removePointMarkersFor(pointMarkers.current, id);
        removeRouteLayer(map, `route-${id}`);
        routeLines.current.delete(id);
      }
    });

    trackingData.forEach((tracking) => {
      const isSelected = tracking.id === selectedId;
      const isOtherInFocus = focusMode && !!selectedId && !isSelected;
      const targetPos: [number, number] = [tracking.current_longitude, tracking.current_latitude];

      const existingDriverMarker = driverMarkers.current.get(tracking.id);
      if (existingDriverMarker) {
        const pos = markerPositions.current.get(tracking.id);
        if (pos) {
          // Etapa 228: o loop para quando chega no alvo; ao mudar o alvo, religa.
          if (pos.target[0] !== targetPos[0] || pos.target[1] !== targetPos[1]) {
            pos.target = targetPos;
            iniciarAnimacao();
          }
        } else markerPositions.current.set(tracking.id, { current: targetPos, target: targetPos });

        const el = createDriverMarkerElement(tracking, isSelected, effectiveDensity);
        const domEl = existingDriverMarker.getElement();
        domEl.innerHTML = el.innerHTML;
        domEl.className = el.className + (offRouteAlerts.has(tracking.id) ? ' deviated-marker' : '');
        domEl.style.opacity = isOtherInFocus ? '0.15' : '1';
        domEl.style.filter = isOtherInFocus ? 'grayscale(0.8) blur(1px)' : 'none';
        domEl.style.pointerEvents = isOtherInFocus ? 'none' : 'auto';

        // Etapa 226: trocar a instancia com setPopup fecha o balao (o Marker.remove()
        // do popup antigo) e o novo nasce fechado — a cada 5 s o operador perdia o
        // que estava lendo. Atualiza o conteudo da instancia aberta no lugar.
        const popupAberto = existingDriverMarker.getPopup();
        if (popupAberto?.isOpen()) {
          // Etapa 124: `setDOMContent` troca os nós e o foco cai no body; devolve ao
          // botão que estava em uso para quem navega por teclado não perder a posição.
          const acaoEmFoco = (document.activeElement as HTMLElement | null)?.dataset?.action;
          popupAberto.setDOMContent(criarConteudoDriverPopup(tracking));
          if (acaoEmFoco) {
            popupAberto
              .getElement()
              ?.querySelector<HTMLButtonElement>(`[data-action="${acaoEmFoco}"]`)
              ?.focus();
          }
        }
      } else {
        const el = createDriverMarkerElement(tracking, isSelected, effectiveDensity);
        if (offRouteAlerts.has(tracking.id)) el.classList.add('deviated-marker');
        const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
          .setLngLat(targetPos)
          .setPopup(createDriverPopup(tracking))
          .addTo(map);
        markerPositions.current.set(tracking.id, { current: targetPos, target: targetPos });
        marker.getElement().addEventListener('click', () => onSelect(tracking.id));
        driverMarkers.current.set(tracking.id, marker);
      }

      // Pickup/Delivery markers.
      if (tracking.order?.pickup_latitude && tracking.order?.pickup_longitude) {
        const pickupId = `${tracking.id}-pickup`;
        if (!pointMarkers.current.has(pickupId)) {
          const el = createPickupMarkerElement(tracking);
          const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
            .setLngLat([tracking.order.pickup_longitude, tracking.order.pickup_latitude])
            .addTo(map);
          pointMarkers.current.set(pickupId, marker);
        }
        const pMarker = pointMarkers.current.get(pickupId);
        if (pMarker) pMarker.getElement().style.opacity = isOtherInFocus ? '0.1' : '1';
      }

      if (tracking.order?.delivery_latitude && tracking.order?.delivery_longitude) {
        const deliveryId = `${tracking.id}-delivery`;
        if (!pointMarkers.current.has(deliveryId)) {
          const el = createDeliveryMarkerElement(tracking);
          const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
            .setLngLat([tracking.order.delivery_longitude, tracking.order.delivery_latitude])
            .addTo(map);
          pointMarkers.current.set(deliveryId, marker);
        }
        const dMarker = pointMarkers.current.get(deliveryId);
        if (dMarker) dMarker.getElement().style.opacity = isOtherInFocus ? '0.1' : '1';
      }

      // Route line — inserção idempotente via routeLines Set.
      if (
        tracking.order?.pickup_latitude && tracking.order?.pickup_longitude &&
        tracking.order?.delivery_latitude && tracking.order?.delivery_longitude &&
        !routeLines.current.has(tracking.id)
      ) {
        const sourceId = `route-${tracking.id}`;
        const vehicleType = tracking.driver?.vehicle_type || 'MOTORCYCLE';
        const color = vehicleColors[vehicleType] || '#00d9ff';
        routeLines.current.add(tracking.id);

        if (map.isStyleLoaded()) {
          const waypoints: [number, number][] = [
            [tracking.order.pickup_longitude, tracking.order.pickup_latitude],
            [tracking.current_longitude, tracking.current_latitude],
            [tracking.order.delivery_longitude, tracking.order.delivery_latitude],
          ];
          // Rota planejada servidor-side (job `route_plan`): zero Directions no browser.
          const planned = parseExpectedRoute(tracking.expected_route);
          const plannedGeometry = planned
            ? {
                type: 'LineString' as const,
                coordinates: planned.map((p) => [p.lng, p.lat] as [number, number]),
              }
            : null;

          const paintFor = (dashed: boolean) => ({
            'line-color': color,
            'line-width': isSelected ? 6 : 4,
            'line-opacity': isOtherInFocus ? 0.05 : 0.7,
            ...(dashed ? { 'line-dasharray': [2, 2] as [number, number] } : {}),
          });

          const renderRoute = (geometry: GeoJSON.Geometry, dashed = false) => {
            if (!mapRef.current || !mapRef.current.isStyleLoaded() || mapRef.current.getSource(sourceId)) return;
            mapRef.current.addSource(sourceId, {
              type: 'geojson',
              data: { type: 'Feature', properties: {}, geometry },
            });
            mapRef.current.addLayer({
              id: sourceId,
              type: 'line',
              source: sourceId,
              layout: { 'line-join': 'round', 'line-cap': 'round' },
              paint: paintFor(dashed),
            });
          };

          if (plannedGeometry) {
            renderRoute(plannedGeometry);
          } else {
            getDirections(waypoints, 'driving-traffic')
              .then((route) => renderRoute((route?.geometry as GeoJSON.Geometry) || { type: 'LineString', coordinates: waypoints }))
              .catch(() => renderRoute({ type: 'LineString', coordinates: waypoints }, true));
          }
        }
      } else if (routeLines.current.has(tracking.id) && map.getLayer(`route-${tracking.id}`)) {
        map.setPaintProperty(`route-${tracking.id}`, 'line-opacity', isOtherInFocus ? 0.05 : (isSelected ? 0.8 : 0.6));
        map.setPaintProperty(`route-${tracking.id}`, 'line-width', isSelected ? 6 : 4);

        if (isSelected && !tracking.is_stopped) {
          const isOff = tracking.is_on_route === false;
          if (isOff) {
            map.setPaintProperty(`route-${tracking.id}`, 'line-color', statusHsl('critical'));
          } else {
            const vehicleType = tracking.driver?.vehicle_type || 'MOTORCYCLE';
            map.setPaintProperty(`route-${tracking.id}`, 'line-color', vehicleColors[vehicleType]);
          }
        }
      }

      // Stopped marker: aparece a partir de `stoppedThreshold` minutos.
      if (tracking.is_stopped) {
        const startTime = stoppedAlerts.get(tracking.id);
        const durationMin = startTime ? Math.floor((Date.now() - startTime) / 60000) : 0;
        if (durationMin >= stoppedThreshold) {
          const stoppedMarkerId = `stopped-${tracking.id}`;
          if (!pointMarkers.current.has(stoppedMarkerId)) {
            const el = createStoppedMarkerElement(tracking, durationMin);
            const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
              .setLngLat([tracking.current_longitude, tracking.current_latitude])
              .addTo(map);
            pointMarkers.current.set(stoppedMarkerId, marker);
          } else {
            const marker = pointMarkers.current.get(stoppedMarkerId);
            if (marker) {
              const el = createStoppedMarkerElement(tracking, durationMin);
              marker.getElement().innerHTML = el.innerHTML;
            }
          }
        }
      } else {
        const stoppedMarkerId = `stopped-${tracking.id}`;
        if (pointMarkers.current.has(stoppedMarkerId)) {
          pointMarkers.current.get(stoppedMarkerId)?.remove();
          pointMarkers.current.delete(stoppedMarkerId);
        }
      }

      // Pedido que deixou de ter coleta/entrega no snapshot nao pode deixar pino orfao.
      if (!tracking.order?.pickup_latitude || !tracking.order?.pickup_longitude) {
        removeMarker(pointMarkers.current, `${tracking.id}-pickup`);
      }
      if (!tracking.order?.delivery_latitude || !tracking.order?.delivery_longitude) {
        removeMarker(pointMarkers.current, `${tracking.id}-delivery`);
      }
    });

    // Auto-fit apenas quando não há seleção ativa.
    if (!selectedId && trackingData.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      trackingData.forEach(t => bounds.extend([t.current_longitude, t.current_latitude]));
      if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 100, maxZoom: 14 });
    }
  }, [
    mapRef, trackingData, loading, selectedId, focusMode, markerDensity,
    isFarZoom, offRouteAlerts, stoppedAlerts, stoppedThreshold, onSelect, iniciarAnimacao,
  ]);

  // Clustering em zoom muito afastado.
  useEffect(() => {
    const map = mapRef.current;
    if (!isLiveMap(map) || loading) return;

    const clearClusters = () => {
      clusterMarkers.current.forEach(m => m.remove());
      clusterMarkers.current.clear();
    };
    const setDriverVisibility = (visible: boolean) => {
      driverMarkers.current.forEach(m => { m.getElement().style.display = visible ? '' : 'none'; });
      pointMarkers.current.forEach(m => { m.getElement().style.display = visible ? '' : 'none'; });
    };

    if (!isVeryFarZoom) {
      clearClusters();
      setDriverVisibility(true);
      return;
    }

    setDriverVisibility(false);

    const cellSize = 0.06; // ~6 km
    const cells = new Map<string, {
      lngSum: number; latSum: number; count: number;
      critical: number; attention: number; operational: number;
      byVehicle: Record<string, number>;
      bounds: mapboxgl.LngLatBounds;
    }>();

    trackingData.forEach(t => {
      const key = `${Math.floor(t.current_longitude / cellSize)}:${Math.floor(t.current_latitude / cellSize)}`;
      const cell = cells.get(key) ?? {
        lngSum: 0, latSum: 0, count: 0,
        critical: 0, attention: 0, operational: 0,
        byVehicle: {} as Record<string, number>,
        bounds: new mapboxgl.LngLatBounds(),
      };
      cell.lngSum += t.current_longitude;
      cell.latSum += t.current_latitude;
      cell.count += 1;
      if (t.is_on_route === false) cell.critical += 1;
      else if (t.is_stopped) cell.attention += 1;
      else cell.operational += 1;
      const vType = t.driver?.vehicle_type || 'MOTORCYCLE';
      cell.byVehicle[vType] = (cell.byVehicle[vType] || 0) + 1;
      cell.bounds.extend([t.current_longitude, t.current_latitude]);
      cells.set(key, cell);
    });

    const activeKeys = new Set(cells.keys());
    clusterMarkers.current.forEach((marker, key) => {
      if (!activeKeys.has(key)) {
        marker.remove();
        clusterMarkers.current.delete(key);
      }
    });

    cells.forEach((cell, key) => {
      const center: [number, number] = [cell.lngSum / cell.count, cell.latSum / cell.count];
      const el = createClusterMarkerElement({
        count: cell.count,
        critical: cell.critical,
        attention: cell.attention,
        operational: cell.operational,
        byVehicle: cell.byVehicle,
      });
      el.addEventListener('click', () => {
        if (!mapRef.current) return;
        if (cell.bounds.isEmpty()) {
          mapRef.current.flyTo({ center, zoom: veryFarZoomThreshold + 2, duration: 900 });
        } else {
          mapRef.current.fitBounds(cell.bounds, { padding: 120, maxZoom: 14, duration: 900 });
        }
      });

      const existing = clusterMarkers.current.get(key);
      if (existing) {
        existing.getElement().innerHTML = el.innerHTML;
        existing.setLngLat(center);
      } else {
        const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
          .setLngLat(center)
          .addTo(map);
        clusterMarkers.current.set(key, marker);
      }
    });
  }, [mapRef, trackingData, loading, isVeryFarZoom, veryFarZoomThreshold]);

  return { resetMarkers, togglePopup };
}
