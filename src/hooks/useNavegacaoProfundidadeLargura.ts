import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Etapa 173 (KPI 6): profundidade (telas abertas por sessao) e largura
 * (rotas distintas) da navegacao por papel. Le da RPC
 * `navegacao_profundidade_largura` (migration 20261218191000), que exige admin.
 */
export interface NavegacaoProfundidadePapel {
  papel: string;
  sessoes: number;
  rotas_distintas: number;
  profundidade_media: number | null;
  profundidade_p50: number | null;
  profundidade_p90: number | null;
}

export function useNavegacaoProfundidadeLargura(dias: number) {
  return useQuery({
    queryKey: ['navegacao-profundidade-largura', dias],
    queryFn: async (): Promise<NavegacaoProfundidadePapel[]> => {
      const { data, error } = await supabase.rpc('navegacao_profundidade_largura', { _dias: dias });
      if (error) throw error;
      return (data ?? []) as NavegacaoProfundidadePapel[];
    },
    staleTime: 60_000,
  });
}
