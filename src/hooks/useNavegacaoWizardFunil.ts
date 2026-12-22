import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Etapa 171 (KPI 4): funil do wizard de novo pedido por passo.
 * Le pela RPC `navegacao_wizard_funil` (migration 20261218191000), que exige
 * papel admin — a mesma exigencia da rota /telemetria.
 */
export interface NavegacaoWizardLinha {
  passo: string;
  iniciaram: number;
  concluiram: number;
  abandonaram: number;
}

export function useNavegacaoWizardFunil(horas: number) {
  return useQuery({
    queryKey: ['navegacao-wizard-funil', horas],
    queryFn: async (): Promise<NavegacaoWizardLinha[]> => {
      const { data, error } = await supabase.rpc('navegacao_wizard_funil', { _horas: horas });
      if (error) throw error;
      return (data ?? []) as NavegacaoWizardLinha[];
    },
    staleTime: 60_000,
  });
}
