import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { qk } from '@/lib/queryKeys';

export interface WebVitalResumo {
  metric: string;
  samples: number;
  p50: number;
  p75: number;
  fora_do_bom: number;
}

/**
 * Resumo dos Web Vitals reportados pelos navegadores em producao (tabela
 * `public.web_vitals`, alimentada pela edge `web-vitals`).
 *
 * A agregacao acontece na RPC `web_vitals_resumo`, que devolve p50/p75 por
 * metrica: trazer as linhas cruas seria paginar dezenas de milhares de beacons
 * para calcular o mesmo numero no navegador.
 */
export function useWebVitalsSummary(horas: number) {
  return useQuery<WebVitalResumo[]>({
    queryKey: qk.webVitals.summary(horas),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('web_vitals_resumo', { _horas: horas });
      if (error) throw error;
      return (data ?? []) as WebVitalResumo[];
    },
    staleTime: 60_000,
    retry: false,
  });
}
