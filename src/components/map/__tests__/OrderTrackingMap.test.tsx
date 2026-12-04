import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const tokenState = { token: null as string | null, error: null as string | null };

vi.mock('../hooks/useMapboxToken', () => ({
  useMapboxToken: () => ({ mapboxToken: tokenState.token, error: tokenState.error }),
}));

const setExpectedRouteMock = vi.fn();
vi.mock('../mapLayers', () => ({
  setupMapLayers: vi.fn(),
  applyRasterOverlay: vi.fn(),
  setDriverTrail: vi.fn(),
  setExpectedRoute: (...args: unknown[]) => setExpectedRouteMock(...args),
}));

vi.mock('@/lib/geo-gateway', () => ({ countMapLoad: vi.fn() }));

// Etapa 58: o provider de tiles vem do banco (`geo_settings.tiles`), então precisa
// de mock — o componente antes era Mapbox fixo.
// Etapa 188: o componente passou a consultar `useEffectiveMapProvider` (a mesma
// regra do LiveMap), então o mock devolve o provedor efetivo e mantém a família.
const tilesState = { provider: 'off' as 'mapbox' | 'google' | 'off' };
const effectiveState = { provider: 'mapbox-dark' as string };
vi.mock('@/hooks/useMapProviderPolicy', () => ({
  useTilesProvider: () => ({ data: tilesState.provider }),
  useEffectiveMapProvider: () => ({ provider: effectiveState.provider, allowed: [] }),
  // Dentro da factory: `vi.mock` é hoisted e não vê o escopo do módulo.
  PROVIDER_FAMILY: {
    'mapbox-dark': 'mapbox',
    'mapbox-sat': 'mapbox',
    'google-roadmap': 'google',
    'google-hybrid': 'google',
    'google-3d': 'google',
    osm: 'oss',
    'esri-sat': 'oss',
  },
}));

const loadGoogleMapsMock = vi.fn(() => Promise.resolve());
vi.mock('../hooks/useGoogleMapsLoader', () => ({
  loadGoogleMaps: () => loadGoogleMapsMock(),
  getGoogleMapsMapId: () => undefined,
}));

// mapbox-gl não instancia em jsdom: stub mínimo da API usada pelo componente.
const mapStub = {
  on: (event: string, cb: () => void) => { if (event === 'style.load') cb(); },
  once: (event: string, cb: () => void) => { if (event === 'style.load') cb(); },
  isStyleLoaded: () => true,
  addSource: vi.fn(),
  addLayer: vi.fn(),
  getSource: () => undefined,
  fitBounds: vi.fn(),
  remove: vi.fn(),
};
const MapMock = vi.fn();
function LngLatBoundsMock() { return { extend: () => ({}) }; }
vi.mock('mapbox-gl', () => ({
  default: {
    accessToken: '',
    // Classe declarada dentro da factory: `vi.mock` é hoisted e não vê o escopo do módulo.
    Map: class { constructor(...args: unknown[]) { MapMock(...args); return mapStub as never; } },
    LngLatBounds: LngLatBoundsMock,
  },
}));

// Stub da Google Maps JS API (carregada por <script>, indisponível no jsdom).
const googleMapStub = { fitBounds: vi.fn() };
Object.assign(window, {
  google: {
    maps: {
      Map: function () { return googleMapStub; },
      Marker: function () { return { setMap: vi.fn() }; },
      Polyline: function () { return { setPath: vi.fn() }; },
      LatLngBounds: function () { return { extend: () => undefined }; },
      SymbolPath: { CIRCLE: 0 },
      event: { trigger: vi.fn() },
    },
  },
});

import { OrderTrackingMap } from '../OrderTrackingMap';
import { countMapLoad } from '@/lib/geo-gateway';
import { applyRasterOverlay } from '../mapLayers';

describe('OrderTrackingMap (etapa 58)', () => {
  beforeEach(() => {
    tokenState.token = null;
    tokenState.error = null;
    tilesState.provider = 'off';
    effectiveState.provider = 'mapbox-dark';
    setExpectedRouteMock.mockClear();
    loadGoogleMapsMock.mockClear();
    MapMock.mockClear();
  });

  it('mostra aviso quando o token do Mapbox não está disponível', () => {
    tokenState.error = 'Token Mapbox não configurado';
    render(<OrderTrackingMap className="h-56" />);
    expect(screen.getByText('Mapa indisponível no momento.')).toBeTruthy();
  });

  it('expõe a região com rótulo acessível quando há token', () => {
    tokenState.token = 'pk.test';
    render(<OrderTrackingMap className="h-56" />);
    expect(screen.getByRole('img', { name: /Mapa do trajeto do pedido/i })).toBeTruthy();
  });

  it('não quebra sem coordenadas nem rota', () => {
    tokenState.token = 'pk.test';
    const { container } = render(<OrderTrackingMap />);
    expect(container.querySelector('[role="img"]')).toBeTruthy();
  });

  it('com geo_settings.tiles = google usa o canvas Google e não instancia o Mapbox', async () => {
    effectiveState.provider = 'google-roadmap';
    tokenState.token = 'pk.test';
    render(<OrderTrackingMap pickup={{ lat: -23.55, lng: -46.63 }} delivery={{ lat: -23.6, lng: -46.7 }} />);

    await vi.waitFor(() => expect(loadGoogleMapsMock).toHaveBeenCalled());
    await vi.waitFor(() => expect(countMapLoad).toHaveBeenCalledWith('google'));

    // Nenhum map load do Mapbox é cobrado quando o Google desenha o mapa.
    expect(MapMock).not.toHaveBeenCalled();
    expect(countMapLoad).not.toHaveBeenCalledWith('mapbox');
    // A atribuição Mapbox não aparece no canvas Google.
    expect(screen.queryByText(/© Mapbox/)).toBeNull();
  });

  // Etapa 188: antes o componente olhava `tiles === 'google'` e ignorava a
  // preferencia do usuario - o mesmo pedido saia com Mapbox aqui e Google no
  // /live-map.
  it('segue a preferencia do usuario, nao so geo_settings.tiles', async () => {
    tilesState.provider = 'off';
    effectiveState.provider = 'google-hybrid';
    tokenState.token = 'pk.test';
    render(<OrderTrackingMap pickup={{ lat: -23.55, lng: -46.63 }} />);

    await vi.waitFor(() => expect(loadGoogleMapsMock).toHaveBeenCalled());
    expect(MapMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/© Mapbox/)).toBeNull();
  });

  it('google-3d no mini-mapa cai no Google 2D (familia), sem canvas 3D', async () => {
    effectiveState.provider = 'google-3d';
    tokenState.token = 'pk.test';
    render(<OrderTrackingMap pickup={{ lat: -23.55, lng: -46.63 }} />);

    await vi.waitFor(() => expect(loadGoogleMapsMock).toHaveBeenCalled());
    expect(MapMock).not.toHaveBeenCalled();
  });

  it('com OSM escolhido o Mapbox continua e recebe o overlay raster', () => {
    effectiveState.provider = 'osm';
    tokenState.token = 'pk.test';
    render(<OrderTrackingMap pickup={{ lat: -23.55, lng: -46.63 }} />);

    expect(MapMock).toHaveBeenCalled();
    expect(applyRasterOverlay).toHaveBeenCalledWith(expect.anything(), 'osm');
  });
});
