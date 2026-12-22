import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Etapa 173 (KPI 6): rotas do app que nao receberam nenhuma visita na janela.
 * A lista de rotas vem do route-config; a RPC so devolve as que faltam.
 */
export interface NavegacaoRotaSemVisita {
  rota: string;
}

export function useNavegacaoRotasSemVisita(rotas: string[], dias: number) {
  return useQuery({
    queryKey: ['navegacao-rotas-sem-visita', rotas, dias],
    enabled: rotas.length > 0,
    queryFn: async (): Promise<NavegacaoRotaSemVisita[]> => {
      const { data, error } = await supabase.rpc('navegacao_rotas_sem_visita', {
        _rotas: rotas,
        _dias: dias,
      });
      if (error) throw error;
      return (data ?? []) as NavegacaoRotaSemVisita[];
    },
    staleTime: 60_000,
  });
}
