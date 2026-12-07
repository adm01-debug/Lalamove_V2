import { useCallback, useEffect } from 'react';
import mapboxgl from 'mapbox-gl';
import { parseExpectedRoute } from '../hooks/useMapMarkers';
import type { TrackingData } from '../hooks/useTrackingData';
import { setExpectedRoute, setDriverTrail, type RoutePoint } from '../mapLayers';
import type { LiveMapState } from './useLiveMapState';

interface UseMapSelectionParams {
  state: LiveMapState;
  selectedTracking: TrackingData | null;
  geofenceRadius: number;
  togglePopup: (id: string) => void;
  fetchHistory: (driverId: string, orderId: string, limit: number) => unknown;
  history: { latitude: number; longitude: number }[];
}

/**
 * Etapa 168: selecao/seguimento do motorista, geofence, playback da trajetoria,
 * rota contratada e rastro. Extraido do LiveMap sem mudanca de comportamento.
 */
export function useMapSelection({
  state,
  selectedTracking,
  geofenceRadius,
  togglePopup,
  fetchHistory,
  history,
}: UseMapSelectionParams) {
  const {
    mapRef,
    playbackMarkerRef,
    historyLineRef,
    historyMarkersRef,
    isFollowing,
    autoZoomEnabled,
    setSelectedId,
    setShowHistoryFor,
    loading,
    mapStyle,
  } = state;

  // Following logic with Magnetic Zoom and Auto-Rotation & Route corridor visibility
  useEffect(() => {
    if (isFollowing && selectedTracking && mapRef.current) {
      const speed = selectedTracking.speed || 0;
      const heading = selectedTracking.heading || 0;
      const targetZoom = Math.max(14, Math.min(18, 18 - speed / 20));

      const center: [number, number] = [
        selectedTracking.current_longitude,
        selectedTracking.current_latitude,
      ];

      // Auto-fit to keep driver and destination visible if close (Requested: Auto Zoom)
      if (autoZoomEnabled && selectedTracking.order?.delivery_longitude) {
        const dest: [number, number] = [
          selectedTracking.order.delivery_longitude,
          selectedTracking.order.delivery_latitude!,
        ];

        // Calculate dynamic padding based on distance
        const dist = Math.sqrt(Math.pow(center[0] - dest[0], 2) + Math.pow(center[1] - dest[1], 2));

        if (dist < 0.08) {
          // ~8km - Keep corridor visible
          const bounds = new mapboxgl.LngLatBounds().extend(center).extend(dest);

          // Calculate ideal bearing to align route vertically for better "corridor" view
          const y = Math.sin(dest[0] - center[0]) * Math.cos(dest[1]);
          const x =
            Math.cos(center[1]) * Math.sin(dest[1]) -
            Math.sin(center[1]) * Math.cos(dest[1]) * Math.cos(dest[0] - center[0]);
          const bearing = (Math.atan2(y, x) * 180) / Math.PI;

          mapRef.current.fitBounds(bounds, {
            padding: { top: 150, bottom: 150, left: 100, right: 100 },
            maxZoom: 17,
            duration: 1500,
            pitch: 45,
            bearing: dist < 0.02 ? bearing : 0, // Only auto-rotate if very close
          });
          return;
        }
      }

      mapRef.current.easeTo({
        center: center,
        duration: 1000,
        zoom: targetZoom,
        pitch: speed > 30 ? 60 : 45,
        bearing: heading,
      });
    }
  }, [isFollowing, selectedTracking, autoZoomEnabled, mapRef]);

  // Update Geofence visualizer
  useEffect(() => {
    if (!mapRef.current || !mapRef.current.isStyleLoaded()) return;

    const source = mapRef.current.getSource('geofence') as mapboxgl.GeoJSONSource;
    if (!source) return;

    if (selectedTracking?.order?.delivery_latitude && selectedTracking?.order?.delivery_longitude) {
      const center = [
        selectedTracking.order.delivery_longitude,
        selectedTracking.order.delivery_latitude,
      ];

      // Create a circle polygon
      const points = 64;
      const coords = [];
      const kmRadius = geofenceRadius / 1000;
      const distanceX = kmRadius / (111.32 * Math.cos((center[1] * Math.PI) / 180));
      const distanceY = kmRadius / 110.574;

      for (let i = 0; i < points; i++) {
        const theta = (i / points) * (2 * Math.PI);
        const x = distanceX * Math.cos(theta);
        const y = distanceY * Math.sin(theta);
        coords.push([center[0] + x, center[1] + y]);
      }
      coords.push(coords[0]);

      source.setData({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [coords],
        },
        properties: {},
      });

      mapRef.current.setLayoutProperty('geofence-fill', 'visibility', 'visible');
      mapRef.current.setLayoutProperty('geofence-outline', 'visibility', 'visible');
    } else {
      mapRef.current.setLayoutProperty('geofence-fill', 'visibility', 'none');
      mapRef.current.setLayoutProperty('geofence-outline', 'visibility', 'none');
    }
  }, [selectedTracking, geofenceRadius, mapRef]);

  // Focus on search result
  /**
   * Etapa 211: precisa ser estavel. O replay recria o intervalo quando a
   * velocidade muda, e esta closure e dependencia daquele efeito; como arrow
   * inline, cada render do LiveMap reiniciava a contagem do replay.
   */
  const handlePlaybackUpdate = useCallback((lat: number, lng: number, heading: number) => {
    if (!mapRef.current) return;

    // Create or update playback marker (Requested: Trajectory Playback Mode)
    if (!playbackMarkerRef.current) {
      const el = document.createElement('div');
      el.innerHTML = `
        <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
          <div style="width:30px;height:30px;background:#8b5cf6;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 0 15px rgba(139,92,246,0.6);border:2px solid white;">
            <span style="font-size:14px;transform:rotate(${heading}deg);">🛸</span>
          </div>
          <div style="background:#8b5cf6;color:white;padding:1px 6px;border-radius:4px;font-size:8px;font-weight:900;margin-top:2px;">HISTÓRICO</div>
        </div>
      `;
      playbackMarkerRef.current = new mapboxgl.Marker({ element: el, anchor: 'center' })
        .setLngLat([lng, lat])
        .addTo(mapRef.current);
    } else {
      playbackMarkerRef.current.setLngLat([lng, lat]);
      const el = playbackMarkerRef.current.getElement();
      const icon = el.querySelector('span');
      if (icon) icon.style.transform = `rotate(${heading}deg)`;
    }

    mapRef.current.easeTo({ center: [lng, lat], duration: 400, zoom: 16 });
  }, [mapRef, playbackMarkerRef]);

  const focusOnTracking = useCallback(
    (tracking: TrackingData) => {
      if (!mapRef.current) return;
      setSelectedId(tracking.id);
      mapRef.current.flyTo({
        center: [tracking.current_longitude, tracking.current_latitude],
        zoom: 15,
        duration: 1200,
        pitch: 60,
      });
      togglePopup(tracking.id);
    },
    [togglePopup, mapRef, setSelectedId],
  );

  // Handle show history event
  useEffect(() => {
    const handleShowHistory = (
      e: CustomEvent<{ driverId: string; orderId: string; driverName: string }>,
    ) => {
      setShowHistoryFor(e.detail);
      fetchHistory(e.detail.driverId, e.detail.orderId, 200);
    };
    window.addEventListener('show-driver-history', handleShowHistory as EventListener);
    return () =>
      window.removeEventListener('show-driver-history', handleShowHistory as EventListener);
  }, [fetchHistory, setShowHistoryFor]);

  const clearHistoryFromMap = useCallback(() => {
    if (mapRef.current && historyLineRef.current) {
      if (mapRef.current.getLayer(historyLineRef.current))
        mapRef.current.removeLayer(historyLineRef.current);
      if (mapRef.current.getSource(historyLineRef.current))
        mapRef.current.removeSource(historyLineRef.current);
      historyLineRef.current = null;
    }
    historyMarkersRef.current.forEach((marker) => marker.remove());
    historyMarkersRef.current = [];
  }, [mapRef, historyLineRef, historyMarkersRef]);

  // Reconciliação de markers, rotas, clustering e animação foram extraídos para `useMapMarkers`.

  // Rota contratada (expected_route) e rastro do motorista selecionado.
  // Reaplica após cada `style.load` (troca de estilo base recria sources/layers vazios).
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    const points = parseExpectedRoute(selectedTracking?.expected_route) ?? [];
    const apply = () => {
      if (mapRef.current) setExpectedRoute(mapRef.current, points);
    };
    if (m.isStyleLoaded()) apply();
    else m.once('style.load', apply);
  }, [selectedTracking, loading, mapStyle, mapRef]);

  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    const trail: RoutePoint[] = history
      .filter((e) => Number.isFinite(e.latitude) && Number.isFinite(e.longitude))
      .map((e) => ({ lat: e.latitude, lng: e.longitude }));
    const apply = () => {
      if (mapRef.current) setDriverTrail(mapRef.current, trail);
    };
    if (m.isStyleLoaded()) apply();
    else m.once('style.load', apply);
  }, [history, loading, mapStyle, mapRef]);

  return { handlePlaybackUpdate, focusOnTracking, clearHistoryFromMap };
}
