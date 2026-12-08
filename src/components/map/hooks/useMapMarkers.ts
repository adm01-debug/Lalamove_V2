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
  type MarkerDensity,
} from '../markerFactories';
import type { TrackingData } from './useTrackingData';
import { useClusterMarkers } from './useClusterMarkers';

import {
  isLiveMap,
  parseExpectedRoute,
  removeMarker,
  removePointMarkersFor,
  removeRouteLayer,
} from './mapLayerHelpers';

export {
  parseExpectedRoute,
  removeRouteLayer,
  removeMarker,
  removePointMarkersFor,
  type LayerRemover,
} from './mapLayerHelpers';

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
  const markerPositions = useRef<
    Map<string, { current: [number, number]; target: [number, number] }>
  >(new Map());
  const pointMarkers = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const routeLines = useRef<Set<string>>(new Set());
  const animationFrameRef = useRef<number | null>(null);

  const { resetClusters } = useClusterMarkers({
    mapRef,
    loading,
    trackingData,
    isVeryFarZoom,
    veryFarZoomThreshold,
    driverMarkers,
    pointMarkers,
  });

  const resetMarkers = useCallback(() => {
    driverMarkers.current.forEach((m) => m.remove());
    driverMarkers.current.clear();
    markerPositions.current.clear();
    pointMarkers.current.forEach((m) => m.remove());
    pointMarkers.current.clear();
    resetClusters();
    routeLines.current.clear();
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, [resetClusters]);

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

    const currentIds = new Set(trackingData.map((t) => t.id));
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
        domEl.className =
          el.className + (offRouteAlerts.has(tracking.id) ? ' deviated-marker' : '');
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
        tracking.order?.pickup_latitude &&
        tracking.order?.pickup_longitude &&
        tracking.order?.delivery_latitude &&
        tracking.order?.delivery_longitude &&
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
            if (
              !mapRef.current ||
              !mapRef.current.isStyleLoaded() ||
              mapRef.current.getSource(sourceId)
            )
              return;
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
              .then((route) =>
                renderRoute(
                  (route?.geometry as GeoJSON.Geometry) || {
                    type: 'LineString',
                    coordinates: waypoints,
                  },
                ),
              )
              .catch(() => renderRoute({ type: 'LineString', coordinates: waypoints }, true));
          }
        }
      } else if (routeLines.current.has(tracking.id) && map.getLayer(`route-${tracking.id}`)) {
        map.setPaintProperty(
          `route-${tracking.id}`,
          'line-opacity',
          isOtherInFocus ? 0.05 : isSelected ? 0.8 : 0.6,
        );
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
      trackingData.forEach((t) => bounds.extend([t.current_longitude, t.current_latitude]));
      if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 100, maxZoom: 14 });
    }
  }, [
    mapRef,
    trackingData,
    loading,
    selectedId,
    focusMode,
    markerDensity,
    isFarZoom,
    offRouteAlerts,
    stoppedAlerts,
    stoppedThreshold,
    onSelect,
    iniciarAnimacao,
  ]);

  return { resetMarkers, togglePopup };
}
