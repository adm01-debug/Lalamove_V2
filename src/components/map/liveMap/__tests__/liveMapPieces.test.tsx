import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LiveMapMetricsHud } from '../LiveMapMetricsHud';
import { LiveMapControlBar } from '../LiveMapControlBar';
import { LiveMapLoadingOverlay } from '../LiveMapLoadingOverlay';
import { LiveMapRasterWarning } from '../LiveMapRasterWarning';
import { LiveMapTokenError } from '../LiveMapTokenError';
import { useLiveMapView } from '../useLiveMapView';
import { useLiveMapHandlers } from '../useLiveMapHandlers';
import type { TrackingData } from '../../hooks/useTrackingData';

const tracking = [
  {
    id: 'a',
    current_latitude: -23.5,
    current_longitude: -46.6,
    speed: 40,
    driver: { vehicle_type: 'MOTORCYCLE' },
  },
  {
    id: 'b',
    current_latitude: -23.6,
    current_longitude: -46.7,
    speed: 0,
    driver: { vehicle_type: 'CAR' },
  },
] as unknown as TrackingData[];

vi.mock('@/hooks/useMapSettings', () => ({
  useMapSettings: () => ({
    offRouteThreshold: 500,
    stoppedThreshold: 300,
    geofenceRadius: 200,
    markerDensity: 'auto',
  }),
}));
vi.mock('@/hooks/useMapProviderPolicy', () => ({
  useEffectiveMapProvider: () => ({ provider: 'google-hybrid', allowed: true }),
}));
vi.mock('@/hooks/useTrackingHistory', () => ({
  useTrackingHistory: () => ({
    history: [],
    loading: false,
    fetchHistory: vi.fn(),
    clearHistory: vi.fn(),
  }),
}));
vi.mock('../../hooks/useMapboxToken', () => ({
  useMapboxToken: () => ({ mapboxToken: 'pk.test', error: null, loading: false }),
}));
vi.mock('../../hooks/useTrackingData', () => ({
  useTrackingData: () => ({ trackingData: [], allTrackingData: [] }),
}));
vi.mock('../../hooks/useMapAlerts', () => ({
  useMapAlerts: () => ({
    offRouteAlerts: new Set(),
    stoppedAlerts: new Map(),
    etaIndicator: new Map(),
  }),
}));
vi.mock('../../hooks/useMapMarkers', () => ({
  useMapMarkers: () => ({ resetMarkers: vi.fn(), togglePopup: vi.fn() }),
}));
function stateBase() {
  return {
    mapRef: { current: null },
    mapContainerRef: { current: null },
    playbackMarkerRef: { current: null },
    historyLineRef: { current: null },
    historyMarkersRef: { current: [] },
    showTrafficRef: { current: true },
    preferredProviderRef: { current: 'mapbox' },
    loading: false,
    setLoading: vi.fn(),
    selectedId: 'a',
    setSelectedId: vi.fn(),
    isFollowing: true,
    setIsFollowing: vi.fn(),
    focusMode: false,
    setFocusMode: vi.fn(),
    showTraffic: true,
    setShowTraffic: vi.fn(),
    mapStyle: 'dark-v11',
    setMapStyle: vi.fn(),
    showHistoryFor: null,
    setShowHistoryFor: vi.fn(),
    showSettings: false,
    setShowSettings: vi.fn(),
    autoZoomEnabled: true,
    isFarZoom: false,
    setIsFarZoom: vi.fn(),
    isVeryFarZoom: false,
    setIsVeryFarZoom: vi.fn(),
    rasterTileFailed: false,
    setRasterTileFailed: vi.fn(),
    FAR_ZOOM_THRESHOLD: 11.5,
    VERY_FAR_ZOOM_THRESHOLD: 9.5,
  };
}

describe('componentes e hooks da etapa 168 (LiveMap)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('LiveMapMetricsHud mostra ativos, alertas, media e parados', () => {
    render(
      <LiveMapMetricsHud
        trackingData={tracking}
        offRouteAlerts={new Set(['b'])}
        stoppedAlerts={new Map([['c', 1]])}
      />,
    );
    expect(screen.getAllByText('02')).toHaveLength(2);
    expect(screen.getByText('01 PARADOS')).toBeInTheDocument();
    expect(screen.getByText('40 KM/H')).toBeInTheDocument();
  });

  it('LiveMapMetricsHud usa travessao quando nao ha veiculo em movimento', () => {
    render(
      <LiveMapMetricsHud
        trackingData={[tracking[1]]}
        offRouteAlerts={new Set()}
        stoppedAlerts={new Map()}
      />,
    );
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('LiveMapControlBar dispara cada alternancia', () => {
    const onToggleSettings = vi.fn();
    const onToggleTraffic = vi.fn();
    const onToggleFollowing = vi.fn();
    const onToggleFocusMode = vi.fn();
    const onRescanNetwork = vi.fn();
    const onChangeMapStyle = vi.fn();
    render(
      <LiveMapControlBar
        showSettings={false}
        onToggleSettings={onToggleSettings}
        mapStyle="dark-v11"
        onChangeMapStyle={onChangeMapStyle}
        showTraffic
        onToggleTraffic={onToggleTraffic}
        isFollowing
        onToggleFollowing={onToggleFollowing}
        focusMode={false}
        onToggleFocusMode={onToggleFocusMode}
        hasSelection
        onRescanNetwork={onRescanNetwork}
      />,
    );
    const botoes = screen.getAllByRole('button');
    botoes.forEach((b) => fireEvent.click(b));
    expect(onToggleSettings).toHaveBeenCalled();
    expect(onToggleTraffic).toHaveBeenCalled();
    expect(onToggleFollowing).toHaveBeenCalled();
    expect(onToggleFocusMode).toHaveBeenCalled();
    expect(onRescanNetwork).toHaveBeenCalled();
  });

  it('LiveMapLoadingOverlay so aparece quando show e verdadeiro', () => {
    const { container, rerender } = render(<LiveMapLoadingOverlay show={false} />);
    expect(container.firstChild).toBeNull();
    rerender(<LiveMapLoadingOverlay show />);
    expect(container.querySelector('.animate-ping')).not.toBeNull();
  });

  it('LiveMapRasterWarning fecha ao acionar o botao', () => {
    const onDismiss = vi.fn();
    const { container, rerender } = render(<LiveMapRasterWarning show onDismiss={onDismiss} />);
    expect(screen.getByText('Provedor de mapa indisponível')).toBeInTheDocument();
    fireEvent.click(container.querySelector('button')!);
    expect(onDismiss).toHaveBeenCalled();
    rerender(<LiveMapRasterWarning show={false} onDismiss={onDismiss} />);
    expect(container.firstChild).toBeNull();
  });

  it('LiveMapTokenError exibe o motivo e a instrucao de configuracao', () => {
    render(<LiveMapTokenError error="Token ausente" className="minha-classe" />);
    expect(screen.getByText('Token ausente')).toBeInTheDocument();
    expect(screen.getByText('Configure MAPBOX_ACCESS_TOKEN')).toBeInTheDocument();
    expect(document.querySelector('.minha-classe')).not.toBeNull();
  });

  it('useLiveMapView deriva contagem, selecao, tempo parado e provedor Google', async () => {
    const { renderHook } = await import('@testing-library/react');
    const state = stateBase();
    const { result } = renderHook(() =>
      useLiveMapView({ state: state as never, vehicleFilter: 'ALL', statusFilter: 'ALL' }),
    );
    expect(result.current.isGoogle3D).toBe(false);
    expect(result.current.isGoogleActive).toBe(true);
    expect(result.current.googleMapTypeId).toBe('hybrid');
    expect(result.current.markerDensity).toBe('auto');
    expect(result.current.geofenceRadius).toBe(200);
  });

  it('useLiveMapHandlers enquadra a frota e limpa estado ao fechar o historico', async () => {
    const { renderHook, act } = await import('@testing-library/react');
    const fitBounds = vi.fn();
    const state = stateBase();
    state.mapRef = { current: { fitBounds } as never };
    state.playbackMarkerRef = { current: { remove: vi.fn() } as never };
    const clearHistory = vi.fn();
    const clearHistoryFromMap = vi.fn();
    const { result } = renderHook(() =>
      useLiveMapHandlers({
        state: state as never,
        trackingData: tracking,
        clearHistory,
        clearHistoryFromMap,
      }),
    );
    act(() => result.current.handleRescanNetwork());
    expect(fitBounds).toHaveBeenCalled();
    act(() => result.current.handleCloseHistory());
    expect(clearHistory).toHaveBeenCalled();
    expect(clearHistoryFromMap).toHaveBeenCalled();
    act(() => result.current.handleClearSelection());
    expect(state.setSelectedId).toHaveBeenCalledWith(null);
    expect(state.setIsFollowing).toHaveBeenCalledWith(false);
    expect(state.setFocusMode).toHaveBeenCalledWith(false);
  });
});
