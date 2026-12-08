import { useCallback, useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import { createClusterMarkerElement } from '../markerFactories';
import { isLiveMap } from './mapLayerHelpers';
import type { TrackingData } from './useTrackingData';

/** ~6 km por celula da grade de clustering. */
const TAMANHO_CELULA = 0.06;

interface UseClusterMarkersParams {
  mapRef: React.MutableRefObject<mapboxgl.Map | null>;
  loading: boolean;
  trackingData: TrackingData[];
  isVeryFarZoom: boolean;
  veryFarZoomThreshold: number;
  /** Markers de motorista -- escondidos enquanto o clustering esta ativo. */
  driverMarkers: React.MutableRefObject<Map<string, mapboxgl.Marker>>;
  /** Markers de coleta/entrega -- escondidos enquanto o clustering esta ativo. */
  pointMarkers: React.MutableRefObject<Map<string, mapboxgl.Marker>>;
}

interface UseClusterMarkersResult {
  /** Destroi os markers de cluster (usado pelo cleanup do mapa). */
  resetClusters: () => void;
}

/**
 * Etapa 169: clustering por grade em zoom muito afastado, extraido do
 * `useMapMarkers`. Acima do limiar os pinos individuais somem e cada celula de
 * ~6 km vira um unico marker com contagem por severidade e por tipo de veiculo;
 * o clique aproxima (ou enquadra) a celula.
 */
export function useClusterMarkers({
  mapRef,
  loading,
  trackingData,
  isVeryFarZoom,
  veryFarZoomThreshold,
  driverMarkers,
  pointMarkers,
}: UseClusterMarkersParams): UseClusterMarkersResult {
  const clusterMarkers = useRef<Map<string, mapboxgl.Marker>>(new Map());

  const resetClusters = useCallback(() => {
    clusterMarkers.current.forEach((m) => m.remove());
    clusterMarkers.current.clear();
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!isLiveMap(map) || loading) return;

    const clearClusters = () => {
      clusterMarkers.current.forEach((m) => m.remove());
      clusterMarkers.current.clear();
    };
    const setDriverVisibility = (visible: boolean) => {
      driverMarkers.current.forEach((m) => {
        m.getElement().style.display = visible ? '' : 'none';
      });
      pointMarkers.current.forEach((m) => {
        m.getElement().style.display = visible ? '' : 'none';
      });
    };

    if (!isVeryFarZoom) {
      clearClusters();
      setDriverVisibility(true);
      return;
    }

    setDriverVisibility(false);

    const cellSize = TAMANHO_CELULA;
    const cells = new Map<
      string,
      {
        lngSum: number;
        latSum: number;
        count: number;
        critical: number;
        attention: number;
        operational: number;
        byVehicle: Record<string, number>;
        bounds: mapboxgl.LngLatBounds;
      }
    >();

    trackingData.forEach((t) => {
      const key = `${Math.floor(t.current_longitude / cellSize)}:${Math.floor(t.current_latitude / cellSize)}`;
      const cell = cells.get(key) ?? {
        lngSum: 0,
        latSum: 0,
        count: 0,
        critical: 0,
        attention: 0,
        operational: 0,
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
  }, [
    mapRef,
    trackingData,
    loading,
    isVeryFarZoom,
    veryFarZoomThreshold,
    driverMarkers,
    pointMarkers,
  ]);

  return { resetClusters };
}
