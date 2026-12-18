import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import { countMapLoad } from '@/lib/geo-gateway';
import type { MapProvider } from '@/hooks/useMapSettings';
import { setupMapLayers, applyRasterOverlay, type RasterProvider } from '../mapLayers';
import type { LiveMapState } from './useLiveMapState';

interface UseMapLayersParams {
  state: LiveMapState;
  mapboxToken: string | null;
  tokenLoading: boolean;
  error: string | null;
  initialCenter: [number, number];
  initialZoom: number;
  showControls: boolean;
  isGoogleActive: boolean;
  preferredProvider: MapProvider;
  resetMarkers: () => void;
}

/**
 * Etapa 168: ciclo de vida do mapa Mapbox — instanciacao, troca de estilo na
 * mesma instancia, overlays raster e visibilidade do trafego. Extraido sem
 * alteracao de comportamento para o LiveMap apenas compor.
 */
export function useMapLayers({
  state,
  mapboxToken,
  tokenLoading,
  error,
  initialCenter,
  initialZoom,
  showControls,
  isGoogleActive,
  preferredProvider,
  resetMarkers,
}: UseMapLayersParams) {
  const {
    mapContainerRef,
    mapRef,
    showTrafficRef,
    preferredProviderRef,
    showTraffic,
    mapStyle,
    setLoading,
    setIsFarZoom,
    setIsVeryFarZoom,
    setRasterTileFailed,
    FAR_ZOOM_THRESHOLD,
    VERY_FAR_ZOOM_THRESHOLD,
  } = state;

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || !mapboxToken) {
      // Sem token o evento 'load' nunca chega: sair do spinner só quando a busca
      // terminou e o provedor efetivo ainda é Mapbox (com Google o token é dispensável).
      // queueMicrotask para não chamar setState de forma síncrona dentro do efeito.
      if (!tokenLoading && !error && !isGoogleActive) queueMicrotask(() => setLoading(false));
      return;
    }
    // Etapa 80: com provedor Google ativo o canvas Mapbox fica escondido — instanciá-lo
    // só queimava map load do Mapbox (style + tiles) sem uso. O `GoogleMapsCanvas`/
    // `Google3DCanvas` desenham o mapa e contabilizam o próprio load.
    // Ao recriar o mapa, os efeitos derivados (declarados antes deste) precisam
    // aguardar o novo 'load' antes de tocar em layers/markers.
    setLoading(true);
    if (isGoogleActive) return;
    mapboxgl.accessToken = mapboxToken;

    mapRef.current = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: `mapbox://styles/mapbox/${mapStyle}`,
      center: initialCenter,
      zoom: initialZoom,
      pitch: 45,
      antialias: true,
    });
    countMapLoad('mapbox');
    // Handle de teste E2E (etapa 62): só em dev, permite ao Playwright inspecionar
    // camadas do mapa sem depender do canvas WebGL.
    if (import.meta.env.DEV) {
      (window as unknown as { __livemap?: mapboxgl.Map }).__livemap = mapRef.current;
    }

    if (showControls) {
      mapRef.current.addControl(
        new mapboxgl.NavigationControl({ visualizePitch: true }),
        'top-right',
      );
      mapRef.current.addControl(new mapboxgl.FullscreenControl(), 'top-right');
    }

    // Etapa 227: le por ref. O mapa nao e mais reinstanciado ao trocar de estilo, entao o
    // handler precisa do valor atual de trafego/overlay, nao o do momento da criacao.
    mapRef.current.on('style.load', () => {
      if (!mapRef.current) return;
      setupMapLayers(mapRef.current, showTrafficRef.current);
      // Reaplica overlay raster (OSM/Esri) após qualquer troca de estilo base.
      const atual = preferredProviderRef.current;
      const rasterProvider: RasterProvider =
        atual === 'osm' ? 'osm' : atual === 'esri-sat' ? 'esri-sat' : null;
      applyRasterOverlay(mapRef.current, rasterProvider, () => setRasterTileFailed(true));
    });

    mapRef.current.on('load', () => {
      setLoading(false);
    });

    // Densidade adaptativa: atualiza a banda de zoom apenas quando cruza o limiar,
    // evitando re-renders excessivos durante o gesto de zoom.
    const handleZoom = () => {
      if (!mapRef.current) return;
      const zoom = mapRef.current.getZoom();
      const far = zoom < FAR_ZOOM_THRESHOLD;
      const veryFar = zoom < VERY_FAR_ZOOM_THRESHOLD;
      setIsFarZoom((prev) => (prev === far ? prev : far));
      setIsVeryFarZoom((prev) => (prev === veryFar ? prev : veryFar));
    };
    mapRef.current.on('zoomend', handleZoom);
    handleZoom();

    return () => {
      resetMarkers();
      if (import.meta.env.DEV) {
        delete (window as unknown as { __livemap?: mapboxgl.Map }).__livemap;
      }
      if (mapRef.current) {
        if (mapRef.current.getLayer('geofence-fill')) mapRef.current.removeLayer('geofence-fill');
        if (mapRef.current.getLayer('geofence-outline'))
          mapRef.current.removeLayer('geofence-outline');
        if (mapRef.current.getSource('geofence')) mapRef.current.removeSource('geofence');
      }
      mapRef.current?.remove();
      // Zera a referência: hooks declarados antes deste efeito (useMapMarkers) ainda
      // rodam no ciclo seguinte e receberiam um mapa já destruído.
      mapRef.current = null;
    };
    // Etapa 227: `mapStyle` fora das deps — trocar de estilo nao recria o mapa nem
    // conta map load novo; o efeito seguinte aplica com setStyle.
    // Item 416: `showTraffic` e `preferredProvider` tambem ficam fora — os efeitos
    // reativos abaixo (visibilidade de `traffic-layer` e overlay raster) aplicam na
    // instancia existente; te-los aqui recriava o mapa e cobrava map load a cada
    // clique no trafego ou troca de provedor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    mapboxToken,
    tokenLoading,
    error,
    initialCenter,
    initialZoom,
    showControls,
    resetMarkers,
    isGoogleActive,
  ]);

  // Mantem as refs usadas pelo handler 'style.load' em dia (etapa 227).
  useEffect(() => {
    showTrafficRef.current = showTraffic;
    preferredProviderRef.current = preferredProvider;
  }, [showTraffic, preferredProvider, showTrafficRef, preferredProviderRef]);

  // Etapa 227: troca de estilo na propria instancia. As camadas/sources somem com o
  // setStyle e voltam pelo handler 'style.load' do efeito de init.
  const estiloInicial = useRef(mapStyle);
  useEffect(() => {
    if (mapStyle === estiloInicial.current) return;
    estiloInicial.current = mapStyle;
    const instancia = mapRef.current;
    if (!instancia || isGoogleActive) return;
    instancia.setStyle(`mapbox://styles/mapbox/${mapStyle}`);
  }, [mapStyle, isGoogleActive, mapRef]);

  // Reactive raster overlay swap (OSM/Esri) sem reinstanciar o mapa.
  useEffect(() => {
    const rasterProvider: RasterProvider =
      preferredProvider === 'osm' ? 'osm' : preferredProvider === 'esri-sat' ? 'esri-sat' : null;
    const apply = () => {
      const mapInstance = mapRef.current;
      if (!mapInstance) return;
      setRasterTileFailed(false);
      applyRasterOverlay(mapInstance, rasterProvider, () => setRasterTileFailed(true));
    };
    if (!mapRef.current) return;
    if (mapRef.current.isStyleLoaded()) apply();
    else mapRef.current.once('style.load', apply);
  }, [preferredProvider, mapRef, setRasterTileFailed]);

  // Toggle traffic
  useEffect(() => {
    if (!mapRef.current || !mapRef.current.isStyleLoaded()) return;
    if (showTraffic) {
      if (mapRef.current.getLayer('traffic-layer'))
        mapRef.current.setLayoutProperty('traffic-layer', 'visibility', 'visible');
    } else {
      if (mapRef.current.getLayer('traffic-layer'))
        mapRef.current.setLayoutProperty('traffic-layer', 'visibility', 'none');
    }
  }, [showTraffic, mapRef]);
}
