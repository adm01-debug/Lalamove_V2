import { useState, useEffect, useMemo, useCallback } from 'react';
import { startOfDay, endOfDay, subDays } from 'date-fns';
import { logger } from '@/utils/logger';
import { useRegionResolution, type Coord } from '@/hooks/useRegionResolver';
import { DEFAULT_FILTERS, type AdvancedReportFilters, type OrderRow } from './advancedReports/tipos';
import { fetchPeriodRange } from './advancedReports/fetchPeriodRange';
import { fetchPerformance } from './advancedReports/fetchPerformance';
import type { ComparisonSummary, PerformanceSummary } from './advancedReports/tipos';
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
  // Item 358: cards de topo vêm da agregação do banco; null = ainda não chegou
  // (ou a RPC não está aplicada), e nesse caso vale o cálculo em JS abaixo.
  const [agregado, setAgregado] = useState<{
    performance: PerformanceSummary;
    comparison: ComparisonSummary;
  } | null>(null);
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

      // Fora do try principal: se a RPC ainda não existe em produção, os cards
      // continuam pelo cálculo em JS — degradar, não quebrar o relatório.
      fetchPerformance(
        { fromISO: startDate.toISOString(), toISO: endDate.toISOString() },
        { fromISO: prevStart.toISOString(), toISO: prevEnd.toISOString() },
      )
        .then(setAgregado)
        .catch((err) => logger.error('Erro ao agregar performance no banco (usando cálculo local):', err));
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
  const performanceCalculada = useMemo(() => buildPerformanceSummary(filtered), [filtered]);

  // Os filtros da tela (veículo, centro de custo, urgência) são aplicados só no
  // navegador; a RPC descreve o período inteiro. Enquanto o painel não pedir
  // essas opções ao banco, a agregação só é usada quando nenhum filtro está ativo
  // — senão os cards descreveriam outro conjunto de pedidos.
  const semFiltrosDeRecorte = useMemo(
    () => {
      const { period, ...recorte } = filters;
      const { period: _p, ...padrao } = DEFAULT_FILTERS;
      void period;
      void _p;
      return JSON.stringify(recorte) === JSON.stringify(padrao);
    },
    [filters],
  );
  const performance = useMemo(
    () => (semFiltrosDeRecorte && agregado ? agregado.performance : performanceCalculada),
    [semFiltrosDeRecorte, agregado, performanceCalculada],
  );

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
  const comparisonCalculada = useMemo(() => buildComparison(filtered, prevFiltered), [filtered, prevFiltered]);
  const comparison = useMemo(
    () => (semFiltrosDeRecorte && agregado ? agregado.comparison : comparisonCalculada),
    [semFiltrosDeRecorte, agregado, comparisonCalculada],
  );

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
