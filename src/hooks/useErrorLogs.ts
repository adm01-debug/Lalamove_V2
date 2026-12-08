import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { uniqueTopic } from '@/lib/realtimeTopic';
import { qk } from '@/lib/queryKeys';

export interface RuntimeErrorLog {
  id: string;
  error_id: string;
  error_name: string;
  error_message: string;
  stack_trace: string | null;
  component_stack: string | null;
  source: string;
  severity: string;
  url: string | null;
  user_agent: string | null;
  user_id: string | null;
  app_version: string | null;
  fingerprint: string | null;
  occurrence_count: number;
  first_seen_at: string;
  last_seen_at: string;
  metadata: Record<string, unknown> | null;
  resolved: boolean;
  resolved_at: string | null;
  resolved_by: string | null;
  created_at: string;
}

interface ErrorLogFilters {
  severity?: string;
  source?: string;
  resolved?: boolean;
  search?: string;
  limit?: number;
}

// Etapa 250: o termo entra na sintaxe de filtro do PostgREST, onde `,` separa
// condicoes e `(` / `)` delimitam o grupo. Sem sanear, `a,b` vira duas condicoes
// e `Error (500)` fecha o grupo antes da hora. Aspas e `\\` tambem tem papel na
// gramatica: trocamos todos por `%`, que e curinga em `ilike` e neutro no filtro
// (o termo continua encontrando o texto, so que sem esses caracteres literais).
export function sanitizeSearchTerm(termo: string): string {
  return termo.replace(/[,()"'\\]/g, '%').trim();
}

export function useErrorLogs(filters: ErrorLogFilters = {}) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['runtime-error-logs', filters],
    queryFn: async () => {
      let consulta = supabase
        .from('runtime_error_logs')
        .select(
          'id, error_id, error_name, error_message, stack_trace, component_stack, source, severity, url, user_agent, user_id, app_version, fingerprint, occurrence_count, first_seen_at, last_seen_at, metadata, resolved, resolved_at, resolved_by, created_at',
        )
        .order('last_seen_at', { ascending: false })
        .limit(filters.limit ?? 100);

      if (filters.severity) consulta = consulta.eq('severity', filters.severity);
      if (filters.source) consulta = consulta.eq('source', filters.source);
      if (filters.resolved !== undefined) consulta = consulta.eq('resolved', filters.resolved);
      const termo = filters.search ? sanitizeSearchTerm(filters.search) : '';
      if (termo) consulta = consulta.or(`error_name.ilike.%${termo}%,error_message.ilike.%${termo}%`);

      const { data, error } = await consulta;
      if (error) {
        // Etapa 250: erro de busca nao pode derrubar a tela inteira como se o
        // servico estivesse fora. A pagina mostra a mensagem e mantem o resto.
        const erro = new Error(error.message ?? 'Failed to fetch error logs');
        erro.name = 'RuntimeErrorLogsQueryError';
        throw erro;
      }
      return (data ?? []) as RuntimeErrorLog[];
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    const channel = supabase
      .channel(uniqueTopic('runtime-error-logs-realtime'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'runtime_error_logs' }, () => {
        queryClient.invalidateQueries({ queryKey: qk.runtimeErrorLogs.all() });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  return query;
}

export function useResolveError() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ errorId, resolved }: { errorId: string; resolved: boolean }) => {
      const { error } = await supabase
        .from('runtime_error_logs')
        .update({
          resolved,
          resolved_at: resolved ? new Date().toISOString() : null,
        })
        .eq('id', errorId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.runtimeErrorLogs.all() });
    },
  });
}

export function useDeleteErrorLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (errorId: string) => {
      const { error } = await supabase.from('runtime_error_logs').delete().eq('id', errorId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.runtimeErrorLogs.all() });
    },
  });
}

export function useErrorStats() {
  return useQuery({
    queryKey: qk.runtimeErrorStats.all(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('runtime_error_logs')
        .select('severity,resolved,occurrence_count,source,last_seen_at');
      if (error) throw new Error('Failed to fetch stats');
      const logs = (data ?? []) as RuntimeErrorLog[];

      const now = new Date();
      const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      return {
        total: logs.length,
        unresolved: logs.filter(l => !l.resolved).length,
        critical: logs.filter(l => l.severity === 'critical' && !l.resolved).length,
        last24hCount: logs.filter(l => new Date(l.last_seen_at) > last24h).length,
        last7dCount: logs.filter(l => new Date(l.last_seen_at) > last7d).length,
        totalOccurrences: logs.reduce((sum, l) => sum + (l.occurrence_count ?? 1), 0),
        bySeverity: logs.reduce((acc, l) => { acc[l.severity] = (acc[l.severity] ?? 0) + 1; return acc; }, {} as Record<string, number>),
        bySource: logs.reduce((acc, l) => { acc[l.source] = (acc[l.source] ?? 0) + 1; return acc; }, {} as Record<string, number>),
      };
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
}
