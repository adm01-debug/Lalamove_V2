import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Loader2, MapPin, AlertTriangle } from 'lucide-react';
import { useMapboxToken } from '@/components/map/hooks/useMapboxToken';
import { countMapLoad } from '@/lib/geo-gateway';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  METRIC_LABEL,
  type HeatmapMetric,
  type HeatmapSeries,
  type PontoDeCalor,
} from './heatmapTipos';

export type { HeatmapMetric } from './heatmapTipos';

export interface GeoHeatmapProps {
  /** Pontos de entrega com métricas (lat/lng + custo + atraso). */
  points: PontoDeCalor[];
  /** Métrica que define o peso de cada ponto no mapa de calor. */
  metric?: HeatmapMetric;
  /** Altura do mapa: pixels ou qualquer valor CSS (`100%` ocupa o quadro da tela). */
  height?: number | string;
  /**
   * Item 597: séries de calor. `entregas` (padrão) usa `points`; `coletas` usa
   * `pickupPoints`. Nada aqui é exclusivo de uma tela: a página `/heatmap` usa as
   * duas séries e o relatório geográfico usa só as entregas.
   */
  series?: HeatmapSeries[];
  /** Pontos de coleta, usados quando `series` inclui `coletas`. */
  pickupPoints?: PontoDeCalor[];
  /** Liga os pontos individuais e os aglomerados; o relatório desliga. */
  showClusters?: boolean;
  /** Classe do invólucro do mapa, para cada tela encaixar no próprio layout. */
  className?: string;
  /** Desenha a legenda sobre o mapa (a página já tem o painel de legenda). */
  showLegend?: boolean;
}

const SOURCE_ID = 'deliveries';
const HEATMAP_LAYER = 'deliveries-heat';
const PICKUP_SOURCE_ID = 'pickups';
const PICKUP_HEAT_LAYER = 'pickups-heat';
// Fonte separada com clustering para os pontos individuais/aglomerados.
// A camada de calor continua usando a fonte não-clusterizada (SOURCE_ID),
// pois heatmap exige pontos brutos, não agregados.
const CLUSTER_SOURCE = 'deliveries-clustered';
const CLUSTER_LAYER = 'deliveries-clusters';
const CLUSTER_COUNT_LAYER = 'deliveries-cluster-count';
const POINT_LAYER = 'deliveries-point';

// A legenda da pagina `/heatmap` anuncia rosa/violeta para entrega; o relatorio,
// que so desenha entregas, usa a escala azul-vermelho da propria legenda.
const CORES_ENTREGA = [
  0, 'rgba(33,102,172,0)',
  0.2, 'rgb(103,169,207)',
  0.4, 'rgb(209,229,240)',
  0.6, 'rgb(253,219,199)',
  0.8, 'rgb(239,138,98)',
  1, 'rgb(178,24,43)',
];
const CORES_ENTREGA_COM_COLETA = [
  0, 'rgba(236,72,153,0)',
  0.1, 'rgba(236,72,153,0.2)',
  0.3, 'rgba(217,70,239,0.4)',
  0.5, 'rgba(168,85,247,0.6)',
  0.7, 'rgba(139,92,246,0.8)',
  1, 'rgba(109,40,217,1)',
];

const VAZIO = { type: 'FeatureCollection' as const, features: [] };

/**
 * Heatmap geográfico interativo (Mapbox GL) — implementação ÚNICA usada pela
 * página `/heatmap` e pelo relatório geográfico (item 597; antes eram dois
 * componentes com paletas e regras de peso diferentes mostrando o mesmo dado).
 *
 * A camada de calor evidencia zonas de maior densidade; ao dar zoom, os pontos
 * individuais passam a ser exibidos. O componente é defensivo: ignora
 * coordenadas inválidas, aguarda o token e limpa a instância no unmount.
 */
export function GeoHeatmap({
  points,
  metric = 'volume',
  height = 360,
  series = ['entregas'],
  pickupPoints,
  showClusters = true,
  className,
  showLegend = true,
}: GeoHeatmapProps) {
  const { mapboxToken, error: tokenError } = useMapboxToken();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [ready, setReady] = useState(false);

  const comColetas = series.includes('coletas');
  const comEntregas = series.includes('entregas');
  const telaComColetas = pickupPoints !== undefined;
  // Item 597: o peso do calor passou a ser compartilhado pela legenda.
  const fonteDaLegenda = !comEntregas && comColetas && pickupPoints ? pickupPoints : points;

  // GeoJSON estável a partir das coordenadas válidas, com peso normalizado (0–1)
  // conforme a métrica escolhida. Volume atribui peso uniforme a cada ponto.
  const construirGeojson = useCallback((lista: PontoDeCalor[] | undefined) => {
    const valid = (lista ?? []).filter(
      (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && !(p.lat === 0 && p.lng === 0),
    );
    const rawValue = (p: PontoDeCalor) =>
      metric === 'cost' ? p.cost : metric === 'delay' ? p.delay : 1;
    const max = metric === 'volume' ? 1 : Math.max(1, ...valid.map(rawValue));
    const features = valid.map((p) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      properties: {
        weight: metric === 'volume' ? 1 : Math.min(1, rawValue(p) / max),
        cost: p.cost,
        delay: p.delay,
      },
    }));
    return { type: 'FeatureCollection' as const, features };
  }, [metric]);

  const geojsonEntregas = useMemo(() => construirGeojson(points), [points, construirGeojson]);
  const geojsonColetas = useMemo(() => construirGeojson(pickupPoints), [pickupPoints, construirGeojson]);

  // Só conta a série que a tela mandou desenhar: série de coletas não fica
  // "vazia" porque não há entrega.
  const semPontos =
    (!comEntregas || geojsonEntregas.features.length === 0) &&
    (!comColetas || geojsonColetas.features.length === 0);

  // O mapa nasce com o primeiro ponto (sem dado nao gasta carga do Mapbox) e nao
  // morre mais quando os pontos somem: trocar o periodo zera a lista por um instante.
  const [jaTevePontos, setJaTevePontos] = useState(!semPontos);
  if (!semPontos && !jaTevePontos) setJaTevePontos(true);

  // Inicializa o mapa uma única vez quando houver token e ponto para mostrar.
  useEffect(() => {
    if (!mapboxToken || !jaTevePontos || mapRef.current || !containerRef.current) return;

    mapboxgl.accessToken = mapboxToken;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [-46.63, -23.55],
      zoom: 9,
    });
    countMapLoad('mapbox');
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');

    map.on('load', () => {
      map.addSource(SOURCE_ID, { type: 'geojson', data: VAZIO });
      map.addSource(PICKUP_SOURCE_ID, { type: 'geojson', data: VAZIO });

      map.addLayer({
        id: HEATMAP_LAYER,
        type: 'heatmap',
        source: SOURCE_ID,
        maxzoom: 15,
        paint: {
          'heatmap-weight': 1,
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 1, 15, 3],
          'heatmap-color': [
            'interpolate', ['linear'], ['heatmap-density'],
            ...CORES_ENTREGA,
          ],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 8, 15, 30],
          'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.9, 15, 0.4],
        },
      });

      // Coletas na paleta azul-esverdeada que a legenda da página já anuncia.
      map.addLayer({
        id: PICKUP_HEAT_LAYER,
        type: 'heatmap',
        source: PICKUP_SOURCE_ID,
        maxzoom: 15,
        paint: {
          'heatmap-weight': 1,
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 1, 15, 3],
          'heatmap-color': [
            'interpolate', ['linear'], ['heatmap-density'],
            0, 'rgba(6,182,212,0)',
            0.2, 'rgba(6,182,212,0.25)',
            0.4, 'rgba(20,184,166,0.5)',
            0.6, 'rgba(16,185,129,0.7)',
            0.8, 'rgba(5,150,105,0.85)',
            1, 'rgba(4,120,87,1)',
          ],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 8, 15, 30],
          'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.9, 15, 0.4],
        },
      });

      if (showClusters) {
        map.addSource(CLUSTER_SOURCE, {
          type: 'geojson',
          data: VAZIO,
          cluster: true,
          clusterMaxZoom: 14,
          clusterRadius: 50,
        });

        // Círculos de cluster: raio/cor escalam pela quantidade de pontos.
        map.addLayer({
          id: CLUSTER_LAYER,
          type: 'circle',
          source: CLUSTER_SOURCE,
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': [
              'step', ['get', 'point_count'],
              'rgb(103,169,207)', 25,
              'rgb(253,219,199)', 100,
              'rgb(239,138,98)', 500,
              'rgb(178,24,43)',
            ],
            'circle-radius': ['step', ['get', 'point_count'], 14, 25, 18, 100, 24, 500, 30],
            'circle-opacity': 0.85,
            'circle-stroke-color': '#fff',
            'circle-stroke-width': 1.5,
          },
        });

        map.addLayer({
          id: CLUSTER_COUNT_LAYER,
          type: 'symbol',
          source: CLUSTER_SOURCE,
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
            'text-size': 12,
          },
          paint: { 'text-color': '#0f172a' },
        });

        map.addLayer({
          id: POINT_LAYER,
          type: 'circle',
          source: CLUSTER_SOURCE,
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 4, 16, 8],
            'circle-color': 'rgb(239,138,98)',
            'circle-stroke-color': '#fff',
            'circle-stroke-width': 1,
            'circle-opacity': 0.9,
          },
        });

        // Popup com detalhes da entrega ao clicar num ponto individual.
        const popup = new mapboxgl.Popup({ closeButton: true, closeOnClick: true });

        // Zoom ao clicar num cluster, expandindo-o.
        map.on('click', CLUSTER_LAYER, (e) => {
          const feature = map.queryRenderedFeatures(e.point, { layers: [CLUSTER_LAYER] })[0];
          const clusterId = feature?.properties?.cluster_id;
          if (clusterId == null || feature.geometry.type !== 'Point') return;
          const center = feature.geometry.coordinates as [number, number];
          const source = map.getSource(CLUSTER_SOURCE) as mapboxgl.GeoJSONSource;
          source.getClusterExpansionZoom(clusterId, (err, zoom) => {
            if (err || zoom == null) return;
            map.easeTo({ center, zoom });
          });
        });

        map.on('mouseenter', CLUSTER_LAYER, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', CLUSTER_LAYER, () => {
          map.getCanvas().style.cursor = '';
        });

        map.on('click', POINT_LAYER, (e) => {
          const feature = e.features?.[0];
          if (!feature || feature.geometry.type !== 'Point') return;

          const coords = feature.geometry.coordinates.slice() as [number, number];
          const cost = Number(feature.properties?.cost ?? 0);
          const delay = Number(feature.properties?.delay ?? 0);

          // Evita saltos de longitude ao dar zoom em wrap-around.
          while (Math.abs(e.lngLat.lng - coords[0]) > 180) {
            coords[0] += e.lngLat.lng > coords[0] ? 360 : -360;
          }

          const delayLabel =
            delay > 0
              ? `<span style="color:#ef4444">+${delay} min de atraso</span>`
              : '<span style="color:#22c55e">No prazo</span>';

          popup
            .setLngLat(coords)
            .setHTML(
              `<div style="font-size:12px;line-height:1.5;color:#0f172a">
                 <strong>Entrega</strong><br/>
                 Custo: ${formatCurrency(Number.isFinite(cost) ? cost : 0)}<br/>
                 ${delayLabel}
               </div>`,
            )
            .addTo(map);
        });

        map.on('mouseenter', POINT_LAYER, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', POINT_LAYER, () => {
          map.getCanvas().style.cursor = '';
        });
      }

      setReady(true);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // Peso e cor da metrica entram no efeito de atualizacao, logo abaixo.
  }, [mapboxToken, jaTevePontos, showClusters]);

  // Atualiza os dados, o peso da métrica e reenquadra o mapa quando mudam.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    (map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined)?.setData(
      comEntregas ? geojsonEntregas : VAZIO,
    );
    (map.getSource(PICKUP_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined)?.setData(
      comColetas ? geojsonColetas : VAZIO,
    );
    (map.getSource(CLUSTER_SOURCE) as mapboxgl.GeoJSONSource | undefined)?.setData(
      comEntregas ? geojsonEntregas : VAZIO,
    );

    const peso =
      metric === 'volume'
        ? 1
        : (['interpolate', ['linear'], ['get', 'weight'], 0, 0, 1, 1] as unknown as number);
    [HEATMAP_LAYER, PICKUP_HEAT_LAYER].forEach((id) => {
      if (map.getLayer(id)) map.setPaintProperty(id, 'heatmap-weight', peso);
    });

    if (map.getLayer(HEATMAP_LAYER)) {
      map.setPaintProperty(HEATMAP_LAYER, 'heatmap-color', [
        'interpolate', ['linear'], ['heatmap-density'],
        ...(telaComColetas ? CORES_ENTREGA_COM_COLETA : CORES_ENTREGA),
      ]);
    }

    const todos = [
      ...(comEntregas ? geojsonEntregas.features : []),
      ...(comColetas ? geojsonColetas.features : []),
    ];
    if (todos.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      todos.forEach((f) => bounds.extend(f.geometry.coordinates as [number, number]));
      map.fitBounds(bounds, { padding: 48, maxZoom: 13, duration: 600 });
    }
  }, [comColetas, comEntregas, geojsonColetas, geojsonEntregas, metric, ready, telaComColetas]);

  if (tokenError) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 text-sm text-muted-foreground"
        style={{ height }}
      >
        <AlertTriangle aria-hidden="true" className="w-5 h-5 text-warning" />
        <span>{tokenError}</span>
      </div>
    );
  }

  return (
    <div className={cn('relative overflow-hidden rounded-lg border border-border', className)} style={{ height }}>
      {/* Nao usar `absolute inset-0`: o CSS do Mapbox impoe `position: relative`
          neste elemento e o mapa ficava com altura 0. */}
      <div ref={containerRef} className="h-full w-full" />
      {semPontos && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-muted text-sm text-muted-foreground">
          <MapPin aria-hidden="true" className="w-5 h-5" />
          <span>
            {comColetas && !comEntregas
              ? 'Sem coordenadas de coleta para exibir no mapa.'
              : 'Sem coordenadas de entrega para exibir no mapa.'}
          </span>
        </div>
      )}
      {!semPontos && !ready && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-muted/40 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin text-primary" />
          <span>Carregando mapa de calor…</span>
        </div>
      )}
      {!semPontos && ready && showLegend && (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-background/85 px-3 py-2 shadow-sm backdrop-blur-sm">
          <p className="mb-1 text-xs font-medium text-foreground">{METRIC_LABEL[metric]}</p>
          <div
            className="h-2 w-32 rounded-full"
            style={{
              background:
                'linear-gradient(to right, rgb(103,169,207), rgb(209,229,240), rgb(253,219,199), rgb(239,138,98), rgb(178,24,43))',
            }}
          />
          <div className="mt-1 flex justify-between text-xs text-muted-foreground">
            <span>Menor</span>
            <span>Maior</span>
          </div>
          {fonteDaLegenda.length > 0 && metric !== 'volume' && (
            <p className="mt-1 text-xs text-muted-foreground">
              {fonteDaLegenda.length} ponto(s) com peso
            </p>
          )}
        </div>
      )}
    </div>
  );
}
