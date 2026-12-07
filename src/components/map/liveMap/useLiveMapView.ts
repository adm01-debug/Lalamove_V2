import { useMemo } from 'react';
import { useMapSettings } from '@/hooks/useMapSettings';
import { useEffectiveMapProvider } from '@/hooks/useMapProviderPolicy';
import { useTrackingHistory } from '@/hooks/useTrackingHistory';
import { useMapboxToken } from '../hooks/useMapboxToken';
import { useTrackingData } from '../hooks/useTrackingData';
import { useMapAlerts } from '../hooks/useMapAlerts';
import { useMapMarkers } from '../hooks/useMapMarkers';
import type { LiveMapState } from './useLiveMapState';
import type { StatusFilter, VehicleFilter } from '../types';

interface UseLiveMapViewParams {
  state: LiveMapState;
  vehicleFilter: VehicleFilter;
  statusFilter: StatusFilter;
}

/**
 * Etapa 168: dados e settings do mapa — token, frota filtrada, alertas, historico,
 * reconciliação de markers, provedor efetivo e valores derivados (contagem por
 * tipo, tempo parado, veiculo selecionado). O componente apenas compõe a tela.
 */
export function useLiveMapView({ state, vehicleFilter, statusFilter }: UseLiveMapViewParams) {
  const {
    mapRef,
    loading,
    selectedId,
    setSelectedId,
    focusMode,
    isFarZoom,
    isVeryFarZoom,
    VERY_FAR_ZOOM_THRESHOLD,
  } = state;

  const { offRouteThreshold, stoppedThreshold, geofenceRadius, markerDensity } = useMapSettings();
  /** Respeita `geo_settings.tiles`: provedor desligado pelo admin nao e renderizado. */
  const { provider: preferredProvider } = useEffectiveMapProvider();
  const isGoogle2D =
    preferredProvider === 'google-roadmap' || preferredProvider === 'google-hybrid';
  const isGoogle3D = preferredProvider === 'google-3d';
  const isGoogleActive = isGoogle2D || isGoogle3D;
  const googleMapTypeId: 'roadmap' | 'hybrid' =
    preferredProvider === 'google-hybrid' ? 'hybrid' : 'roadmap';

  const { mapboxToken, error, loading: tokenLoading } = useMapboxToken();
  const { trackingData, allTrackingData } = useTrackingData(vehicleFilter, statusFilter);
  const { offRouteAlerts, stoppedAlerts, etaIndicator } = useMapAlerts(trackingData);
  const { history, loading: historyLoading, fetchHistory, clearHistory } = useTrackingHistory();

  const { resetMarkers, togglePopup } = useMapMarkers({
    mapRef,
    loading,
    trackingData,
    selectedId,
    onSelect: setSelectedId,
    focusMode,
    markerDensity,
    isFarZoom,
    isVeryFarZoom,
    veryFarZoomThreshold: VERY_FAR_ZOOM_THRESHOLD,
    offRouteAlerts,
    stoppedAlerts,
    stoppedThreshold,
  });

  const selectedTracking = useMemo(
    () => trackingData.find((t) => t.id === selectedId) || null,
    [trackingData, selectedId],
  );

  const stoppedSince = selectedId ? stoppedAlerts.get(selectedId) : undefined;
  // eslint-disable-next-line react-hooks/purity
  const stoppedSeconds = stoppedSince ? Math.floor((Date.now() - stoppedSince) / 1000) : 0;

  const vehicleCounts = useMemo(
    () =>
      trackingData.reduce(
        (acc, t) => {
          const type = t.driver?.vehicle_type || 'MOTORCYCLE';
          acc[type] = (acc[type] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      ),
    [trackingData],
  );

  return {
    mapboxToken,
    error,
    tokenLoading,
    trackingData,
    allTrackingData,
    offRouteAlerts,
    stoppedAlerts,
    etaIndicator,
    history,
    historyLoading,
    fetchHistory,
    clearHistory,
    resetMarkers,
    togglePopup,
    offRouteThreshold,
    stoppedThreshold,
    geofenceRadius,
    markerDensity,
    preferredProvider,
    isGoogle2D,
    isGoogle3D,
    isGoogleActive,
    googleMapTypeId,
    selectedTracking,
    stoppedSeconds,
    vehicleCounts,
  };
}
