import { useCallback, useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';
import {
  type UserPreferences,
  aplicarPreferenciasNoNavegador,
  mesclarPreferencias,
  normalizarPreferencias,
  preferenciasLocais,
} from '@/lib/userPreferences';

/**
 * Etapa 154 — preferencias por usuario no servidor.
 *
 * Fluxo: localStorage primeiro (instantaneo e vale offline) -> leitura do banco
 * hidrata o navegador quando o usuario esta logado -> cada mudanca e gravada com
 * upsert. Quando a tabela ainda nao existe (banco sem a migration), a leitura
 * falha em silencio e o sistema segue com o comportamento antigo.
 */
interface UseUserPreferencesRetorno {
  preferencias: UserPreferences;
  carregando: boolean;
  salvar: (parcial: Partial<UserPreferences>) => Promise<void>;
}

export function useUserPreferences(): UseUserPreferencesRetorno {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const chave = useMemo(() => ['user_preferences', user?.id ?? 'anonimo'] as const, [user?.id]);

  const local = useMemo(
    () => (typeof window === 'undefined' ? {} : preferenciasLocais()),
    [],
  );

  const consulta = useQuery({
    queryKey: chave,
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    queryFn: async (): Promise<UserPreferences | null> => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('user_preferences')
        .select('preferences')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error || !data) return null;
      return normalizarPreferencias(data.preferences);
    },
    select: (server) => {
      if (!server) return local;
      // `select` roda a cada mudanca de cache (refetch, setQueryData, foco da
      // janela) e nao pode escrever no localStorage: `local` e lido uma unica
      // vez na montagem, entao depois que o usuario troca o tema ele ainda tem
      // o valor antigo e a escrita desfazia a escolha. A gravacao no navegador
      // fica no efeito abaixo, so quando o dado do servidor muda de verdade.
      return mesclarPreferencias(local, server);
    },
  });

  const doServidor = consulta.data;
  useEffect(() => {
    if (doServidor) aplicarPreferenciasNoNavegador(doServidor);
  }, [doServidor]);

  const mutacao = useMutation({
    mutationFn: async (proximas: UserPreferences) => {
      if (!user?.id) return;
      await supabase
        .from('user_preferences')
        .upsert({ user_id: user.id, preferences: proximas as unknown as Json }, { onConflict: 'user_id' });
    },
  });

  const salvar = useCallback(
    async (parcial: Partial<UserPreferences>) => {
      const proximas = { ...(consulta.data ?? local), ...parcial };
      aplicarPreferenciasNoNavegador(proximas);
      queryClient.setQueryData(chave, proximas);
      // Preferencia que nao subiu continua valendo nesta maquina.
      await mutacao.mutateAsync(proximas).catch(() => undefined);
    },
    [consulta.data, local, mutacao, queryClient, chave],
  );

  return {
    preferencias: consulta.data ?? local,
    carregando: consulta.isLoading,
    salvar,
  };
}
