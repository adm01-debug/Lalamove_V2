import { useRef, useState } from 'react';
import type { MapProvider } from '@/hooks/useMapSettings';

/**
 * Etapa 168: estado e refs do LiveMap num hook so. Os refs de mapa precisam ser
 * compartilhados com os hooks de camadas/selecao, que recebem este objeto.
 */
export function useLiveMapState() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);

  const historyLineRef = useRef<string | null>(null);
  const historyMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const playbackMarkerRef = useRef<mapboxgl.Marker | null>(null);
  // Etapa 227: o handler 'style.load' deixa de ser recriado a cada troca de estilo
  // (o mapa nao e mais reinstanciado), entao ele le estes valores por ref.
  const showTrafficRef = useRef(true);
  const preferredProviderRef = useRef<MapProvider>('mapbox-dark');

  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showTraffic, setShowTraffic] = useState(true);
  const [mapStyle, setMapStyle] = useState<'dark-v11' | 'satellite-streets-v12'>('dark-v11');
  const [showHistoryFor, setShowHistoryFor] = useState<{
    driverId: string;
    orderId: string;
    driverName: string;
  } | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // O playback da trajetoria vive no MapHistoryPanel, que ja controla indice,
  // velocidade e loop. Aqui (LiveMap) so o resultado chega, via onPlaybackUpdate.
  // Auto-zoom segue o motorista selecionado enquanto o mapa esta em "seguir".
  const [autoZoomEnabled] = useState(true);
  // Densidade adaptativa por zoom: em visão afastada, força marcadores compactos
  // (reduz poluição visual / colisão de rótulos — clustering leve, sem alterar dados).
  const [isFarZoom, setIsFarZoom] = useState(false);
  const FAR_ZOOM_THRESHOLD = 11.5;
  // Clustering real: em zoom muito distante, agrega motoristas em bolhas com contagem.
  const [isVeryFarZoom, setIsVeryFarZoom] = useState(false);
  const VERY_FAR_ZOOM_THRESHOLD = 9.5;
  // Tile do provedor raster gratis recusado: avisa na tela em vez de mapa cinza.
  const [rasterTileFailed, setRasterTileFailed] = useState(false);

  return {
    mapContainerRef,
    mapRef,
    historyLineRef,
    historyMarkersRef,
    playbackMarkerRef,
    showTrafficRef,
    preferredProviderRef,
    loading,
    setLoading,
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
    setShowHistoryFor,
    showSettings,
    setShowSettings,
    autoZoomEnabled,
    isFarZoom,
    setIsFarZoom,
    isVeryFarZoom,
    setIsVeryFarZoom,
    rasterTileFailed,
    setRasterTileFailed,
    FAR_ZOOM_THRESHOLD,
    VERY_FAR_ZOOM_THRESHOLD,
  };
}

export type LiveMapState = ReturnType<typeof useLiveMapState>;
