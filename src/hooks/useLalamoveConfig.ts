import { useEffect, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  applyLalamoveHealth,
  isLalamoveConfigured,
  subscribeLalamoveConfigured,
} from '@/lib/lalamove-config';

/** Assina o estado compartilhado para o componente re-renderizar quando ele virar. */
export function useLalamoveConfigured(): boolean {
  return useSyncExternalStore(
    subscribeLalamoveConfigured,
    isLalamoveConfigured,
    isLalamoveConfigured,
  );
}

/**
 * Item 554: pergunta ao servidor se a Lalamove está configurada, em vez de
 * confiar no `localStorage`. A sonda é `check-external-api` com
 * `service: 'lalamove'` — a mesma usada pelo painel de saúde, que tem cache de
 * 5 min do lado da edge para não gastar a quota de `/v3/cities`.
 *
 * Nunca desliga as consultas por falha de rede: só quando a resposta diz que
 * falta credencial.
 */
export function useLalamoveConfigSync(): void {
  const { data } = useQuery({
    queryKey: ['lalamove', 'config-sync'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('check-external-api', {
        body: { service: 'lalamove' },
      });
      if (error) throw error;
      return data as { status?: string; message?: string } | null;
    },
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    refetchIntervalInBackground: false,
    retry: false,
  });

  useEffect(() => {
    if (data) applyLalamoveHealth(data.status, data.message);
  }, [data]);
}