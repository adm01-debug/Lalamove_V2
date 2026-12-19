import { useSearchParamsState } from './useSearchParamsState';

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

const SEVERIDADES: readonly SeverityFilter[] = ['ALL', 'CRITICAL', 'WARNING', 'INFO'];
const AGRUPAMENTOS: readonly GroupBy[] = ['none', 'severity', 'type', 'time'];
const ORDENACOES: readonly SortBy[] = ['newest', 'oldest', 'severity'];
const MODOS: readonly ViewMode[] = ['list', 'compact'];

/**
 * Mantém filtros e preferências de visualização dos alertas na URL,
 * preservando estado ao recarregar ou compartilhar o link.
 * Valores default (e valores inválidos) são omitidos da query string.
 * Passa pelo helper único `useSearchParamsState` (UX-145).
 */
export function useAlertsUrlState(): AlertsUrlState {
  // Etapa 153: filtro troca o conteudo da mesma tela — replace, para o Voltar
  // nao precisar de um clique por filtro aplicado.
  const [severityFilter, setSeverity] = useSearchParamsState<SeverityFilter>('severity', 'ALL', SEVERIDADES, { replace: true });
  const [groupBy, setGroupBy] = useSearchParamsState<GroupBy>('groupBy', 'severity', AGRUPAMENTOS, { replace: true });
  const [sortBy, setSortBy] = useSearchParamsState<SortBy>('sortBy', 'newest', ORDENACOES, { replace: true });
  const [viewMode, setViewMode] = useSearchParamsState<ViewMode>('viewMode', 'list', MODOS, { replace: true });

  return {
    severityFilter,
    groupBy,
    sortBy,
    viewMode,
    setSeverityFilter: (severity: string) => setSeverity(severity as SeverityFilter),
    setGroupBy,
    setSortBy,
    setViewMode,
  };
}
