import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Etapa 174 (UX-174): numeros da aba "Navegacao" de /telemetria.
 *
 * Le pela RPC `navegacao_visao_geral` (migration 20270110120000), que exige papel
 * admin — a mesma exigencia da rota /telemetria (MFA incluso). Devolve uma linha
 * por rota de destino, ja ordenada por visitas.
 */
export interface NavegacaoVisaoGeral {
  to_path: string;
  visitas: number;
  voltar_app: number;
  voltar_navegador: number;
  becos_sem_saida: number;
  cliques_de_frustracao: number;
  ms_mediana_troca: number | null;
}

export function useNavegacaoVisaoGeral(horas: number) {
  return useQuery({
    queryKey: ['navegacao-visao-geral', horas],
    queryFn: async (): Promise<NavegacaoVisaoGeral[]> => {
      const { data, error } = await supabase.rpc('navegacao_visao_geral', { _horas: horas });
      if (error) throw error;
      return (data ?? []) as NavegacaoVisaoGeral[];
    },
    staleTime: 60_000,
  });
}
