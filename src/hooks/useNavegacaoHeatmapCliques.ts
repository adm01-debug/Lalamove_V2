import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Etapa 176: cliques amostrados numa celula da grade 20x20, por rota e viewport. */
export interface NavegacaoCelulaDeClique {
  rota: string;
  viewport: string;
  celula: string;
  cliques: number;
}

export function useNavegacaoHeatmapCliques(dias: number) {
  return useQuery({
    queryKey: ['navegacao-heatmap-cliques', dias],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('navegacao_heatmap_cliques', { _dias: dias });
      if (error) throw error;
      return (data ?? []) as NavegacaoCelulaDeClique[];
    },
    staleTime: 60_000,
  });
}
