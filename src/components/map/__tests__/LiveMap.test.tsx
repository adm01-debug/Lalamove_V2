import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';

vi.mock('../hooks/useMapboxToken', () => ({
  useMapboxToken: () => ({ mapboxToken: 'pk.test', error: null }),
}));

vi.mock('../mapLayers', () => ({
  setupMapLayers: vi.fn(),
  USING_OWN_KEY: false,
  applyRasterOverlay: vi.fn(),
  setDriverTrail: vi.fn(),
  setExpectedRoute: vi.fn(),
}));

const countMapLoadMock = vi.fn();
vi.mock('@/lib/geo-gateway', () => ({ countMapLoad: (...a: unknown[]) => countMapLoadMock(...a) }));

const providerState = vi.hoisted(() => ({ current: 'mapbox-dark' }));
vi.mock('@/hooks/useMapProviderPolicy', () => ({
  useEffectiveMapProvider: () => ({ provider: providerState.current, allowed: [] }),
  PROVIDER_FAMILY: { 'mapbox-dark': 'mapbox', 'mapbox-sat': 'mapbox' },
  google3dAvailable: () => false,
}));

vi.mock('../hooks/useGoogleMapsLoader', () => ({
  loadGoogleMaps: () => Promise.resolve(),
  getGoogleMapsMapId: () => undefined,
  USING_OWN_KEY: false,
}));

// Stub minimo do mapbox-gl: o teste so olha quantas instancias foram criadas e se o
// estilo foi trocado na mesma instancia.
// `vi.mock` e hoisted: os spies precisam nascer dentro da factory.
const mocks = vi.hoisted(() => ({ MapMock: vi.fn(), setStyle: vi.fn() }));
const { MapMock, setStyle } = mocks;

vi.mock('mapbox-gl', () => {
  class StubMap {
    opts: { style: string };
    on = vi.fn();
    once = vi.fn();
    isStyleLoaded = () => true;
    addControl = vi.fn();
    getCanvas = () => document.createElement('canvas');
    getContainer = () => document.createElement('div');
    getZoom = () => 13;
    getSource = () => undefined;
    addSource = vi.fn();
    addLayer = vi.fn();
    getLayer = () => undefined;
    removeLayer = vi.fn();
    removeSource = vi.fn();
    setPaintProperty = vi.fn();
    setLayoutProperty = vi.fn();
    fitBounds = vi.fn();
    easeTo = vi.fn();
    flyTo = vi.fn();
    setStyle = mocks.setStyle;
    remove = vi.fn();
    constructor(opts: { style: string }) {
      this.opts = opts;
      mocks.MapMock(opts);
    }
  }
  return {
    default: {
      Map: StubMap,
      Marker: class { setLngLat() { return this; } setPopup() { return this; } addTo() { return this; } getElement() { return document.createElement('div'); } getPopup() { return null; } remove() {} togglePopup() {} },
      NavigationControl: class {},
      FullscreenControl: class {},
      LngLatBounds: class { extend() { return this; } isEmpty() { return false; } },
    },
    Map: StubMap,
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

import { LiveMap } from '../LiveMap';

describe('LiveMap ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â troca de estilo sem recriar o mapa (etapa 227)', () => {
  beforeEach(() => {
    MapMock.mockClear();
    setStyle.mockClear();
    countMapLoadMock.mockClear();
    providerState.current = 'mapbox-dark';
  });

  it('aplica setStyle na mesma instancia e nao conta um map load novo', () => {
    render(<LiveMap />);
    expect(MapMock).toHaveBeenCalledTimes(1);
    expect(countMapLoadMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('map.actions.styleSatellite'));

    // Antes da 227 `mapStyle` estava nas deps do efeito de init: cada clique destruia o
    // mapa e criava outro, contando um map load cobrado pelo Mapbox.
    expect(MapMock).toHaveBeenCalledTimes(1);
    expect(countMapLoadMock).toHaveBeenCalledTimes(1);
    expect(setStyle).toHaveBeenCalledWith('mapbox://styles/mapbox/satellite-streets-v12');
  });

  it('ligar/desligar o trafego nao recria o mapa nem conta map load novo (item 416)', () => {
    render(<LiveMap />);
    expect(MapMock).toHaveBeenCalledTimes(1);
    expect(countMapLoadMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('map.actions.traffic'));

    expect(MapMock).toHaveBeenCalledTimes(1);
    expect(countMapLoadMock).toHaveBeenCalledTimes(1);
    expect(countMapLoadMock).toHaveBeenCalledWith('mapbox');
  });

  it('trocar o provedor nao recria o mapa nem cobra map load novo (item 416)', () => {
    const { rerender } = render(<LiveMap />);
    expect(MapMock).toHaveBeenCalledTimes(1);
    expect(countMapLoadMock).toHaveBeenCalledTimes(1);

    // Ex.: provedor efetivo mudou de mapbox-dark para esri-sat (overlay raster).
    act(() => {
      providerState.current = 'esri-sat';
    });
    rerender(<LiveMap />);

    expect(MapMock).toHaveBeenCalledTimes(1);
    expect(countMapLoadMock).toHaveBeenCalledTimes(1);
    expect(countMapLoadMock).toHaveBeenCalledWith('mapbox');
  });
});