import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Etapa 170 (KPI 3): tempo das 4 tarefas-chave por semana (p50/p90).
 * Le pela RPC `navegacao_tarefas_resumo` (migration 20261218191000), que exige
 * papel admin — a mesma exigencia da rota /telemetria.
 */
export interface NavegacaoTarefaLinha {
  task_id: string;
  semana: string;
  amostras: number;
  p50: number;
  p90: number;
}

export function useNavegacaoTarefas(semanas: number) {
  return useQuery({
    queryKey: ['navegacao-tarefas', semanas],
    queryFn: async (): Promise<NavegacaoTarefaLinha[]> => {
      const { data, error } = await supabase.rpc('navegacao_tarefas_resumo', { _semanas: semanas });
      if (error) throw error;
      return (data ?? []) as NavegacaoTarefaLinha[];
    },
    staleTime: 60_000,
  });
}