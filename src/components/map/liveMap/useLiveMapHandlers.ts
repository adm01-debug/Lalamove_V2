import { useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import type { TrackingData } from '../hooks/useTrackingData';
import type { LiveMapState } from './useLiveMapState';

interface UseLiveMapHandlersParams {
  state: LiveMapState;
  trackingData: TrackingData[];
  clearHistory: () => void;
  clearHistoryFromMap: () => void;
}

/**
 * Etapa 168: acoes do operador no mapa — reenquadrar a frota, fechar o historico
 * (limpando marcador/linha de playback) e limpar a selecao do veiculo.
 */
export function useLiveMapHandlers({
  state,
  trackingData,
  clearHistory,
  clearHistoryFromMap,
}: UseLiveMapHandlersParams) {
  const {
    mapRef,
    playbackMarkerRef,
    setSelectedId,
    setIsFollowing,
    setFocusMode,
    setShowHistoryFor,
  } = state;

  const handleRescanNetwork = useCallback(() => {
    if (mapRef.current && trackingData.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      trackingData.forEach((t) => bounds.extend([t.current_longitude, t.current_latitude]));
      mapRef.current.fitBounds(bounds, { padding: 100, maxZoom: 14 });
    }
  }, [mapRef, trackingData]);

  const handleCloseHistory = useCallback(() => {
    setShowHistoryFor(null);
    clearHistory();
    clearHistoryFromMap();
    if (playbackMarkerRef.current) {
      playbackMarkerRef.current.remove();
      playbackMarkerRef.current = null;
    }
  }, [setShowHistoryFor, clearHistory, clearHistoryFromMap, playbackMarkerRef]);

  const handleClearSelection = useCallback(() => {
    setSelectedId(null);
    setIsFollowing(false);
    setFocusMode(false);
  }, [setSelectedId, setIsFollowing, setFocusMode]);

  return { handleRescanNetwork, handleCloseHistory, handleClearSelection };
}
