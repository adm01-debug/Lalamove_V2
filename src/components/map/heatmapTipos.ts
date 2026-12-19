/** Métrica usada para ponderar a densidade do heatmap. */
export type HeatmapMetric = 'volume' | 'cost' | 'delay';

/** Item 597: quais camadas de calor o mapa desenha. */
export type HeatmapSeries = 'coletas' | 'entregas';

/** Rótulo descritivo da métrica ativa exibido na legenda. */
export const METRIC_LABEL: Record<HeatmapMetric, string> = {
  volume: 'Densidade de entregas',
  cost: 'Concentração de custo',
  delay: 'Concentração de atraso',
};

import type { Coord } from '@/hooks/useRegionResolver';

/**
 * Ponto de peso do mapa de calor. Estruturalmente idêntico ao
 * `WeightedGeoPoint` do relatório geográfico, mas aqui é a forma mínima que o
 * mapa precisa — a página `/heatmap` tem os próprios pontos de coleta/entrega.
 */
export interface PontoDeCalor extends Coord {
  /** Custo total (peso da métrica "custo"). */
  cost: number;
  /** Atraso em minutos, nunca negativo (peso da métrica "atraso"). */
  delay: number;
}
