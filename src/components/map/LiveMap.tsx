import { useEffect, type Dispatch, type SetStateAction } from 'react';
import { useInRouterContext, useSearchParams } from 'react-router-dom';
import 'mapbox-gl/dist/mapbox-gl.css';
import './liveMap.css';
import { MapSearchPanel } from './MapSearchPanel';
import { MapLegend } from './MapLegend';
import { MapHUD } from './MapHUD';
import { MapSettingsPanel } from './MapSettingsPanel';
import { type VehicleFilter, type StatusFilter } from './types';
import { useLiveMapState } from './liveMap/useLiveMapState';
import { useMapLayers } from './liveMap/useMapLayers';
import { useMapSelection } from './liveMap/useMapSelection';
import { LiveMapMetricsHud } from './liveMap/LiveMapMetricsHud';
import { LiveMapControlBar } from './liveMap/LiveMapControlBar';
import { LiveMapLoadingOverlay } from './liveMap/LiveMapLoadingOverlay';
import { LiveMapRasterWarning } from './liveMap/LiveMapRasterWarning';
import { LiveMapGoogleLayer } from './liveMap/LiveMapGoogleLayer';
import { LiveMapOverlays } from './liveMap/LiveMapOverlays';
import { LiveMapTokenError } from './liveMap/LiveMapTokenError';
import { useLiveMapView } from './liveMap/useLiveMapView';
import { useLiveMapHandlers } from './liveMap/useLiveMapHandlers';

export type { VehicleFilter, StatusFilter };

// Constantes de módulo: como default parameter, um literal `[-46.6544, -23.5629]`
// cria nova referência a cada render e reinicializa o mapa (deps do useEffect de
// init), que re-adicionava markers a uma instância já removida.
const DEFAULT_CENTER: [number, number] = [-46.6544, -23.5629];
const DEFAULT_ZOOM = 12;

interface LiveMapProps {
  className?: string;
  showControls?: boolean;
  initialCenter?: [number, number];
  initialZoom?: number;
  vehicleFilter?: VehicleFilter;
  statusFilter?: StatusFilter;
}

/**
 * Item 511 (etapa 162): `/live-map?motorista=<driver_id>` abre o mapa ja com
 * o motorista do link selecionado. O tracking chega depois do load, entao o
 * efeito espera `trackingData`; o parametro so e consumido uma vez para o
 * operador poder clicar outro motorista sem ser puxado de volta. Fica fora do
 * corpo do LiveMap para o mapa continuar renderizavel sem Router (testes).
 */
function MotoristaDaUrl({
  trackingData,
  setSelectedId,
  setIsFollowing,
}: {
  trackingData: ReadonlyArray<{ id: string; driver_id?: string | null }>;
  setSelectedId: Dispatch<SetStateAction<string | null>>;
  setIsFollowing: Dispatch<SetStateAction<boolean>>;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const motoristaDaUrl = searchParams.get('motorista');
  useEffect(() => {
    if (!motoristaDaUrl) return;
    const doMotorista = trackingData.find(
      (t) => t.driver_id === motoristaDaUrl || t.id === motoristaDaUrl,
    );
    if (!doMotorista) return;
    setSelectedId(doMotorista.id);
    setIsFollowing(true);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('motorista');
        return next;
      },
      { replace: true },
    );
  }, [motoristaDaUrl, trackingData, setSelectedId, setIsFollowing, setSearchParams]);
  return null;
}

export function LiveMap({
  className = '',
  showControls = true,
  initialCenter = DEFAULT_CENTER,
  initialZoom = DEFAULT_ZOOM,
  vehicleFilter = 'ALL',
  statusFilter = 'ALL',
}: LiveMapProps) {
  const state = useLiveMapState();
  const {
    mapContainerRef,
    loading,
    selectedId,
    setSelectedId,
    isFollowing,
    setIsFollowing,
    focusMode,
    setFocusMode,
    showTraffic,
    setShowTraffic,
    mapStyle,
    setMapStyle,
    showHistoryFor,
    showSettings,
    setShowSettings,
    rasterTileFailed,
    setRasterTileFailed,
  } = state;

  const view = useLiveMapView({ state, vehicleFilter, statusFilter });

  // O parametro so existe dentro do Router (producao e testes com MemoryRouter).

  const emRouter = useInRouterContext();

  useMapLayers({
    state,
    mapboxToken: view.mapboxToken,
    tokenLoading: view.tokenLoading,
    error: view.error,
    initialCenter,
    initialZoom,
    showControls,
    isGoogleActive: view.isGoogleActive,
    preferredProvider: view.preferredProvider,
    resetMarkers: view.resetMarkers,
  });

  const { handlePlaybackUpdate, focusOnTracking, clearHistoryFromMap } = useMapSelection({
    state,
    selectedTracking: view.selectedTracking,
    geofenceRadius: view.geofenceRadius,
    togglePopup: view.togglePopup,
    fetchHistory: view.fetchHistory,
    history: view.history,
  });

  const firstCoords =
    view.trackingData.length > 0
      ? { lat: view.trackingData[0].current_latitude, lng: view.trackingData[0].current_longitude }
      : null;

  const { handleRescanNetwork, handleCloseHistory, handleClearSelection } = useLiveMapHandlers({
    state,
    trackingData: view.trackingData,
    clearHistory: view.clearHistory,
    clearHistoryFromMap,
  });

  if (view.error) return <LiveMapTokenError error={view.error} className={className} />;

  return (
    <div
      className={`relative rounded-xl overflow-hidden border border-border/50 shadow-2xl group/map-container ${className}`}
    >
      {emRouter && (
        <MotoristaDaUrl
          trackingData={view.trackingData}
          setSelectedId={setSelectedId}
          setIsFollowing={setIsFollowing}
        />
      )}
      <LiveMapMetricsHud
        trackingData={view.trackingData}
        offRouteAlerts={view.offRouteAlerts}
        stoppedAlerts={view.stoppedAlerts}
      />
      <LiveMapControlBar
        showSettings={showSettings}
        onToggleSettings={() => setShowSettings(!showSettings)}
        mapStyle={mapStyle}
        onChangeMapStyle={setMapStyle}
        showTraffic={showTraffic}
        onToggleTraffic={() => setShowTraffic(!showTraffic)}
        isFollowing={isFollowing}
        onToggleFollowing={() => setIsFollowing(!isFollowing)}
        focusMode={focusMode}
        onToggleFocusMode={() => setFocusMode(!focusMode)}
        hasSelection={Boolean(selectedId)}
        onRescanNetwork={handleRescanNetwork}
      />{' '}
      <MapSearchPanel
        allTrackingData={view.allTrackingData}
        trackingCount={view.trackingData.length}
        onFocusTracking={focusOnTracking}
      />
      <MapHUD
        selectedTracking={view.selectedTracking}
        offRoute={selectedId ? view.offRouteAlerts.has(selectedId) : false}
        stoppedTime={view.stoppedSeconds}
        etaOriginal={selectedId ? view.etaIndicator.get(selectedId)?.original : undefined}
        trend={selectedId ? view.etaIndicator.get(selectedId)?.trend : 'stable'}
        offRouteThreshold={view.offRouteThreshold}
        geofenceRadius={view.geofenceRadius}
        stoppedThreshold={view.stoppedThreshold}
      />
      <MapLegend vehicleCounts={view.vehicleCounts} />
      <MapSettingsPanel show={showSettings} onClose={() => setShowSettings(false)} />
      <LiveMapLoadingOverlay show={loading && !view.isGoogleActive} />
      <div
        ref={mapContainerRef}
        className="w-full h-full"
        style={{ minHeight: '600px', visibility: view.isGoogleActive ? 'hidden' : 'visible' }}
      />
      <LiveMapRasterWarning
        show={rasterTileFailed && !view.isGoogleActive}
        onDismiss={() => setRasterTileFailed(false)}
      />
      <LiveMapGoogleLayer
        isGoogleActive={view.isGoogleActive}
        isGoogle3D={view.isGoogle3D}
        initialCenter={initialCenter}
        initialZoom={initialZoom}
        googleMapTypeId={view.googleMapTypeId}
        vehicleFilter={vehicleFilter}
        statusFilter={statusFilter}
        onSelect={setSelectedId}
      />
      <LiveMapOverlays
        showControls={showControls}
        firstCoords={firstCoords}
        showHistoryFor={showHistoryFor}
        history={view.history}
        historyLoading={view.historyLoading}
        onCloseHistory={handleCloseHistory}
        onPlaybackUpdate={handlePlaybackUpdate}
        selectedId={selectedId}
        onClearSelection={handleClearSelection}
      />
    </div>
  );
}
