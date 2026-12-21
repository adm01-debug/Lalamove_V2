import { describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * Item 511 (etapa 162): `/live-map?motorista=<driver_id>` abre o mapa com o
 * motorista do link selecionado.
 */
vi.mock('mapbox-gl/dist/mapbox-gl.css', () => ({}));
vi.mock('../liveMap.css', () => ({}));

const estado = vi.hoisted(() => ({
  setSelectedId: vi.fn(),
  setIsFollowing: vi.fn(),
}));

vi.mock('@/components/map/liveMap/useLiveMapState', () => ({
  useLiveMapState: () => ({
    mapContainerRef: { current: null },
    loading: false,
    selectedId: null,
    setSelectedId: estado.setSelectedId,
    isFollowing: false,
    setIsFollowing: estado.setIsFollowing,
    focusMode: false,
    setFocusMode: vi.fn(),
    showTraffic: true,
    setShowTraffic: vi.fn(),
    mapStyle: 'dark-v11',
    setMapStyle: vi.fn(),
    showHistoryFor: null,
    showSettings: false,
    setShowSettings: vi.fn(),
    rasterTileFailed: false,
    setRasterTileFailed: vi.fn(),
  }),
}));

vi.mock('@/components/map/liveMap/useLiveMapView', () => ({
  useLiveMapView: () => ({
    mapboxToken: null,
    tokenLoading: false,
    error: null,
    isGoogleActive: true,
    isGoogle3D: false,
    googleMapTypeId: 'roadmap',
    preferredProvider: 'google',
    trackingData: [
      { id: 't1', driver_id: 'd1', current_latitude: -23.5, current_longitude: -46.6 },
      { id: 't2', driver_id: 'd2', current_latitude: -23.6, current_longitude: -46.7 },
    ],
    allTrackingData: [],
    selectedTracking: null,
    offRouteAlerts: new Set<string>(),
    stoppedAlerts: new Map<string, number>(),
    stoppedSeconds: 0,
    etaIndicator: new Map(),
    offRouteThreshold: 10,
    geofenceRadius: 200,
    stoppedThreshold: 15,
    vehicleCounts: {},
    history: [],
    historyLoading: false,
  }),
}));

vi.mock('@/components/map/liveMap/useMapLayers', () => ({ useMapLayers: () => {} }));
vi.mock('@/components/map/liveMap/useMapSelection', () => ({
  useMapSelection: () => ({
    handlePlaybackUpdate: vi.fn(),
    focusOnTracking: vi.fn(),
    clearHistoryFromMap: vi.fn(),
  }),
}));
vi.mock('@/components/map/liveMap/useLiveMapHandlers', () => ({
  useLiveMapHandlers: () => ({
    handleRescanNetwork: vi.fn(),
    handleCloseHistory: vi.fn(),
    handleClearSelection: vi.fn(),
  }),
}));

import { LiveMap } from '../LiveMap';

const montar = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <LiveMap showControls={false} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('LiveMap ?motorista= (item 511)', () => {
  it('seleciona o motorista do link e entra em modo seguir', async () => {
    montar('/live-map?motorista=d2');

    await waitFor(() => expect(estado.setSelectedId).toHaveBeenCalledWith('t2'));
    expect(estado.setIsFollowing).toHaveBeenCalledWith(true);
  });

  it('motorista fora do rastreamento ativo nao seleciona ninguem', async () => {
    montar('/live-map?motorista=nao-existe');

    await new Promise((r) => setTimeout(r, 20));
    expect(estado.setSelectedId).not.toHaveBeenCalled();
  });
});
