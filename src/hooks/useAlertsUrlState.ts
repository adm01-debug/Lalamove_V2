import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

export type SeverityFilter = 'ALL' | 'CRITICAL' | 'WARNING' | 'INFO';
export type GroupBy = 'none' | 'severity' | 'type' | 'time';
export type SortBy = 'newest' | 'oldest' | 'severity';
export type ViewMode = 'list' | 'compact';

export interface AlertsUrlState {
  severityFilter: SeverityFilter;
  groupBy: GroupBy;
  sortBy: SortBy;
  viewMode: ViewMode;
  setSeverityFilter: (severity: string) => void;
  setGroupBy: (val: GroupBy) => void;
  setSortBy: (val: SortBy) => void;
  setViewMode: (val: ViewMode) => void;
}

/**
 * Mantém filtros e preferências de visualização dos alertas na URL,
 * preservando estado ao recarregar ou compartilhar o link.
 * Valores default são omitidos da query string.
 */
export function useAlertsUrlState(): AlertsUrlState {
  const [searchParams, setSearchParams] = useSearchParams();

  const severityFilter = (searchParams.get('severity') as SeverityFilter) || 'ALL';
  const groupBy = (searchParams.get('groupBy') as GroupBy) || 'severity';
  const sortBy = (searchParams.get('sortBy') as SortBy) || 'newest';
  const viewMode = (searchParams.get('viewMode') as ViewMode) || 'list';

  const setSeverityFilter = useCallback((severity: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (severity !== 'ALL') newParams.set('severity', severity);
    else newParams.delete('severity');
    setSearchParams(newParams);
  }, [searchParams, setSearchParams]);

  const setGroupBy = useCallback((val: GroupBy) => {
    const newParams = new URLSearchParams(searchParams);
    if (val !== 'severity') newParams.set('groupBy', val);
    else newParams.delete('groupBy');
    setSearchParams(newParams);
  }, [searchParams, setSearchParams]);

  const setSortBy = useCallback((val: SortBy) => {
    const newParams = new URLSearchParams(searchParams);
    if (val !== 'newest') newParams.set('sortBy', val);
    else newParams.delete('sortBy');
    setSearchParams(newParams);
  }, [searchParams, setSearchParams]);

  const setViewMode = useCallback((val: ViewMode) => {
    const newParams = new URLSearchParams(searchParams);
    if (val !== 'list') newParams.set('viewMode', val);
    else newParams.delete('viewMode');
    setSearchParams(newParams);
  }, [searchParams, setSearchParams]);

  return {
    severityFilter,
    groupBy,
    sortBy,
    viewMode,
    setSeverityFilter,
    setGroupBy,
    setSortBy,
    setViewMode,
  };
}
