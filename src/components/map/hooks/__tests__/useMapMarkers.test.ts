import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type mapboxgl from 'mapbox-gl';
import { useMapMarkers } from '../useMapMarkers';
import type { TrackingData } from '../useTrackingData';

const addTo = vi.fn();
const setLngLat = vi.fn();
const setPopup = vi.fn();
const getElement = vi.fn();
const remove = vi.fn();
let currentPopup: Record<string, unknown> | null = null;

vi.mock('mapbox-gl', () => ({
  default: {
    LngLatBounds: class { extend() { return this; } isEmpty() { return false; } },
    Marker: class {
      addTo = (map: unknown) => {
        if (!map || !(map as { getCanvas?: () => unknown }).getCanvas?.()) {
          throw new TypeError("Cannot read properties of undefined (reading 'appendChild')");
        }
        addTo(map);
        return this;
      };
      setLngLat = (pos: unknown) => {
        setLngLat(pos);
        return this;
      };
      setPopup = (p: unknown) => {
        setPopup(p);
        return this;
      };
      getPopup = () => currentPopup;
      getElement = () => {
        getElement();
        return document.createElement('div');
      };
      remove = () => remove();
    },
  },
}));

vi.mock('../../markerFactories', () => ({
  createDriverMarkerElement: () => Object.assign(document.createElement('div'), { innerHTML: '' }),
  createDriverPopup: () => ({}),
  criarConteudoDriverPopup: () => document.createElement('div'),
  createPickupMarkerElement: () => document.createElement('div'),
  createDeliveryMarkerElement: () => document.createElement('div'),
  createStoppedMarkerElement: () => document.createElement('div'),
  createClusterMarkerElement: () => document.createElement('div'),
}));

/** Mapa com canvas vivo — o caso normal. */
function liveMap() {
  return {
    getCanvas: () => document.createElement('canvas'),
    getContainer: () => document.createElement('div'),
    isStyleLoaded: () => true,
    getSource: () => ({ setData: vi.fn() }),
    addSource: vi.fn(),
    addLayer: vi.fn(),
    getLayer: () => undefined,
    setPaintProperty: vi.fn(),
    setLayoutProperty: vi.fn(),
    fitBounds: vi.fn(),
    easeTo: vi.fn(),
    flyTo: vi.fn(),
  } as unknown as mapboxgl.Map;
}

/** Instância já destruída por map.remove() — getCanvas() vira undefined. */
function destroyedMap() {
  return {
    getCanvas: () => undefined,
    getContainer: () => undefined,
    isStyleLoaded: () => false,
    getSource: () => undefined,
    addSource: vi.fn(),
    addLayer: vi.fn(),
    getLayer: () => undefined,
    setPaintProperty: vi.fn(),
  } as unknown as mapboxgl.Map;
}

const makeTracking = (overrides: Partial<TrackingData> = {}): TrackingData =>
  ({
    id: 't1',
    order_id: 'o1',
    driver_id: 'd1',
    current_latitude: -23.5,
    current_longitude: -46.6,
    heading: 0,
    speed: 30,
    is_on_route: true,
    is_stopped: false,
    eta_minutes: 20,
    ...overrides,
  }) as TrackingData;

function renderMarkers(overrides: Record<string, unknown> = {}) {
  const mapRef = { current: liveMap() };
  const props = {
    mapRef,
    loading: false,
    trackingData: [makeTracking()],
    selectedId: null as string | null,
    onSelect: vi.fn(),
    focusMode: false,
    markerDensity: 'comfortable' as const,
    isFarZoom: false,
    isVeryFarZoom: false,
    veryFarZoomThreshold: 11,
    offRouteAlerts: new Set<string>(),
    stoppedAlerts: new Map<string, number>(),
    stoppedThreshold: 5,
    ...overrides,
  };
  const hook = renderHook((p: typeof props) => useMapMarkers(p), { initialProps: props });
  return { ...hook, mapRef, props };
}

describe('useMapMarkers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPopup = null;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('cria um marker por veículo quando o mapa está vivo', () => {
    renderMarkers();
    expect(addTo).toHaveBeenCalledTimes(1);
    expect(setLngLat).toHaveBeenCalledWith([-46.6, -23.5]);
  });

  it('não cria markers enquanto o loading do mapa é true', () => {
    renderMarkers({ loading: true });
    expect(addTo).not.toHaveBeenCalled();
  });

  it('não toca em mapa destruído (regressão do appendChild no StrictMode)', () => {
    const mapRef = { current: destroyedMap() };
    expect(() => renderMarkers({ mapRef })).not.toThrow();
    expect(addTo).not.toHaveBeenCalled();
  });

  it('não toca em mapa nulo (cleanup já zerou map.current)', () => {
    const mapRef = { current: null };
    expect(() => renderMarkers({ mapRef })).not.toThrow();
    expect(addTo).not.toHaveBeenCalled();
  });

  it('sobrevive a getCanvas() que lança (Mapbox removeu o canvas)', () => {
    const mapRef = {
      current: {
        ...liveMap(),
        getCanvas: () => {
          throw new Error('Map has already been removed');
        },
      } as unknown as mapboxgl.Map,
    };
    expect(() => renderMarkers({ mapRef })).not.toThrow();
    expect(addTo).not.toHaveBeenCalled();
  });

  it('remove o marker do veículo que saiu do tracking', () => {
    const { rerender, props } = renderMarkers();
    expect(addTo).toHaveBeenCalledTimes(1);
    rerender({ ...props, trackingData: [] });
    expect(remove).toHaveBeenCalled();
  });

  it('resetMarkers limpa todos os markers criados', () => {
    const { result } = renderMarkers();
    result.current.resetMarkers();
    expect(remove).toHaveBeenCalled();
  });

  it('atualiza o balao aberto sem fechar nem trocar de instancia (etapa 226)', () => {
    const popupAberto = { isOpen: () => true, setDOMContent: vi.fn(), remove: vi.fn() };
    currentPopup = popupAberto;
    const { rerender, props } = renderMarkers();
    setPopup.mockClear();

    rerender({ ...props, trackingData: [makeTracking({ current_latitude: -23.6 })] });

    // Antes da 226: `Marker.setPopup(novo)` remove o popup atual, ou seja, fechava o
    // balao que o operador estava lendo a cada atualizacao de posicao (5 s).
    expect(setPopup).not.toHaveBeenCalled();
    expect(popupAberto.setDOMContent).toHaveBeenCalled();
    expect(popupAberto.remove).not.toHaveBeenCalled();
  });

  it('nao monta conteudo de balao quando o popup esta fechado', () => {
    const popupFechado = { isOpen: () => false, setDOMContent: vi.fn() };
    currentPopup = popupFechado;
    const { rerender, props } = renderMarkers();
    setPopup.mockClear();

    rerender({ ...props, trackingData: [makeTracking({ current_latitude: -23.6 })] });

    expect(setPopup).not.toHaveBeenCalled();
    expect(popupFechado.setDOMContent).not.toHaveBeenCalled();
  });

  describe('loop de animacao (etapa 228)', () => {
    it('para de pedir frames quando nao ha nenhum motorista', () => {
      renderMarkers({ trackingData: [] });
      const raf = window.requestAnimationFrame as unknown as ReturnType<typeof vi.fn>;
      const primeiro = raf.mock.calls[0]?.[0] as FrameRequestCallback | undefined;
      expect(primeiro).toBeTypeOf('function');
      raf.mockClear();
      primeiro!(0);
      // Sem marker nao ha o que interpolar: nao reagenda.
      expect(raf).not.toHaveBeenCalled();
    });
  });
});

describe('animacao do marcador (etapa 228)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  function comRafImediato() {
    const fila: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      fila.push(cb);
      return fila.length;
    });
    return fila;
  }

  it('interpola enquanto esta longe e para de reagendar ao chegar no alvo', () => {
    const fila = comRafImediato();
    const { rerender, props } = renderMarkers();
    // Nova leitura de GPS: alvo bem distante da posicao atual.
    rerender({ ...props, trackingData: [makeTracking({ current_latitude: -23.6 })] });
    setLngLat.mockClear();

    let frames = 0;
    while (fila.length > 0 && frames < 500) {
      const cb = fila.shift()!;
      cb(0);
      frames += 1;
    }

    // Aproximou do alvo em passos (nao "teletransportou") e o loop acabou.
    expect(setLngLat.mock.calls.length).toBeGreaterThan(1);
    expect(frames).toBeLessThan(500);
    expect(fila).toHaveLength(0);
    const ultimo = setLngLat.mock.calls.at(-1)?.[0] as [number, number];
    expect(ultimo[1]).toBeCloseTo(-23.6, 6);
  });
});
