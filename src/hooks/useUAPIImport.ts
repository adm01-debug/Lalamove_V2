import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { qk } from '@/lib/queryKeys';

/**
 * Progresso do importador do histórico da UAPI (item 558).
 *
 * O `bulk-import` grava em `lalamove_uapi_sessions.cursor_import` em que ponto
 * da paginação parou. Sem ler isso, a tela não teria como dizer ao admin se o
 * histórico já terminou ou quantas execuções ainda faltam.
 */
export interface CursorImportacao {
  last_id?: string;
  total_imported?: number;
  total_updated?: number;
  total_pages?: number;
  concluido?: boolean;
  atualizado_em?: string;
}

export interface ResultadoImportacao {
  totalImported: number;
  totalUpdated: number;
  totalPages: number;
  concluido: boolean;
  lastId: string;
  reimportacaoCompleta: boolean;
  errors: string[];
}

export function useUAPIImportacao() {
  return useQuery({
    queryKey: qk.uapi.all(),
    queryFn: async (): Promise<{ sessaoId: string | null; cursor: CursorImportacao | null }> => {
      const { data, error } = await supabase
        .from('lalamove_uapi_sessions')
        .select('id, cursor_import')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return {
        sessaoId: data?.id ?? null,
        cursor: (data?.cursor_import as CursorImportacao | null) ?? null,
      };
    },
    staleTime: 30_000,
  });
}

export function useImportarHistoricoUAPI() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { maxPages?: number; pageSize?: number }): Promise<ResultadoImportacao> => {
      const { data, error } = await supabase.functions.invoke('lalamove-uapi', {
        body: { action: 'bulk-import', ...params },
      });
      if (error) throw error;
      if (data?.error) throw new Error(String(data.error));
      return data as ResultadoImportacao;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.uapi.all() });
      qc.invalidateQueries({ queryKey: ['lalamove', 'orders'] });
    },
  });
}
