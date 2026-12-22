import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Etapa 178/179/180: numeros por braco dos experimentos de navegacao. */
export interface NavegacaoExperimento {
  experimento: string;
  variante: string;
  usuarios: number;
  sessoes: number;
  cliques_no_voltar: number;
  cliques_no_fab: number;
  tarefas_concluidas: number;
  voltar_do_navegador: number;
  rage_clicks: number;
  cliques_canto_inferior: number;
  usuarios_com_fab: number;
}

export function useNavegacaoExperimentos(dias: number) {
  return useQuery({
    queryKey: ['navegacao-experimentos', dias],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('navegacao_experimentos', { _dias: dias });
      if (error) throw error;
      return (data ?? []) as NavegacaoExperimento[];
    },
    staleTime: 60_000,
  });
}
