import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Etapa 181 (UX-181): alertas de regressao de navegacao ja criados.
 *
 * A rotina `public.navegacao_regressao` (cron `navegacao-alerta-regressao`,
 * segunda 11:00 UTC) grava em `alerts` com `type = NAVIGATION_REGRESSION` e
 * `metadata.subtype` = `BROWSER_BACK` (todas as telas) ou `DEAD_END` (rota nova
 * com beco sem saida). O cartao so le o que ja foi relatado.
 */
export interface RegressaoDeNavegacao {
  id: string;
  severity: string;
  title: string;
  message: string;
  created_at: string;
  metadata: { subtype?: string; rota?: string; variacao_pct?: number | null } | null;
}

export function useNavegacaoRegressoes(dias: number) {
  return useQuery({
    queryKey: ['navegacao-regressoes', dias],
    queryFn: async (): Promise<RegressaoDeNavegacao[]> => {
      const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from('alerts')
        .select('id, severity, title, message, created_at, metadata')
        .eq('type', 'NAVIGATION_REGRESSION')
        .gte('created_at', desde)
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []) as unknown as RegressaoDeNavegacao[];
    },
    staleTime: 60_000,
  });
}