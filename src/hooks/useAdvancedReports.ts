import { useState, useEffect, useMemo, useCallback } from 'react';
import { startOfDay, endOfDay, subDays } from 'date-fns';
import { logger } from '@/utils/logger';
import { useRegionResolution, type Coord } from '@/hooks/useRegionResolver';
import { DEFAULT_FILTERS, type AdvancedReportFilters, type OrderRow } from './advancedReports/tipos';
import { fetchPeriodRange } from './advancedReports/fetchPeriodRange';
import {
  buildComparison,
  buildCostSummary,
  buildDaily,
  buildDailyComparison,
  buildFilterOptions,
  buildGeography,
  buildGeoPoints,
  buildPerformanceSummary,
  buildPredicate,
} from './advancedReports/resumos';

export { DEFAULT_FILTERS, fetchPeriodRange };
export type {
  AdvancedReportFilters,
  ComparisonMetrics,
  ComparisonSummary,
  CostSummary,
  DailyComparisonPoint,
  FilterOptions,
  DailyPoint,
  GeoRow,
  PerformanceSummary,
  WeightedGeoPoint,
} from './advancedReports/tipos';

/**
 * Consolida os relatórios avançados do período selecionado.
 *
 * A implementação foi dividida por responsabilidade em `./advancedReports/`:
 * `tipos.ts` (contratos), `fetchPeriodRange.ts` (consulta paginada) e
 * `resumos.ts` (agregadores puros). Este módulo mantém a API pública que as
 * telas consomem.
 */
export function useAdvancedReports(filters: AdvancedReportFilters) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [prevRows, setPrevRows] = useState<OrderRow[]>([]);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    const days = parseInt(filters.period, 10) || 30;
    const now = new Date();
    const startDate = startOfDay(subDays(now, days));
    const endDate = endOfDay(now);
    // Janela anterior de mesmo tamanho, imediatamente antes do período atual.
    const prevStart = startOfDay(subDays(now, days * 2));
    const prevEnd = endOfDay(subDays(now, days + 1));

    try {
      const [current, previous] = await Promise.all([
        fetchPeriodRange(startDate.toISOString(), endDate.toISOString()),
        // Falha na janela anterior nao deve quebrar o relatorio principal.
        fetchPeriodRange(prevStart.toISOString(), prevEnd.toISOString()).catch((err) => {
          logger.error('Erro ao carregar janela anterior dos relatorios:', err);
          return [] as OrderRow[];
        }),
      ]);
      setRows(current);
      setPrevRows(previous);
    } catch (err) {
      logger.error('Erro ao carregar relatorios avancados:', err);
      setError(err instanceof Error ? err : new Error(String(err)));
      setRows([]);
      setPrevRows([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filters.period]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, [fetchData]);

  const filterOptions = useMemo(() => buildFilterOptions(rows), [rows]);

  const predicate = useMemo(() => buildPredicate(filters), [filters]);

  const filtered = useMemo(() => rows.filter(predicate), [rows, predicate]);
  const prevFiltered = useMemo(() => prevRows.filter(predicate), [prevRows, predicate]);

  const cost = useMemo(() => buildCostSummary(filtered), [filtered]);
  const performance = useMemo(() => buildPerformanceSummary(filtered), [filtered]);

  // Coordenadas de entrega para reverse geocoding (regiões precisas).
  const geoCoords = useMemo<Coord[]>(
    () => buildGeoPoints(filtered).map((p) => ({ lat: p.lat, lng: p.lng })),
    [filtered],
  );
  const geoPoints = useMemo(() => buildGeoPoints(filtered), [filtered]);
  const regionResolution = useRegionResolution(geoCoords);
  const resolvedRegions = regionResolution.regions;

  const geography = useMemo(() => buildGeography(filtered, resolvedRegions), [filtered, resolvedRegions]);

  const daily = useMemo(() => buildDaily(filtered, filters.period), [filtered, filters.period]);

  // Comparação período atual vs. período anterior (mesmos filtros/tamanho).
  const comparison = useMemo(() => buildComparison(filtered, prevFiltered), [filtered, prevFiltered]);

  // Série diária sobreposta: período atual vs. anterior alinhados por deslocamento.
  const dailyComparison = useMemo(
    () => buildDailyComparison(filtered, prevFiltered, filters.period),
    [filtered, prevFiltered, filters.period],
  );

  return {
    loading,
    refreshing,
    error,
    fetchData,
    filterOptions,
    filteredRows: filtered,
    cost,
    performance,
    geography,
    daily,
    dailyComparison,
    comparison,
    geoResolution: regionResolution,
    geoPoints,
  };
}
