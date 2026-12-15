import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { qk } from '@/lib/queryKeys';

export interface EstadoChaveEmail {
  chave: string;
  configurada: boolean;
}

/**
 * Diz se a chave de envio de e-mail foi cadastrada (secret da edge ou cofre
 * `edge_secrets`). Sem ela o alerta de novo dispositivo registra o acesso mas
 * nao envia nada — e falhava em silencio.
 */
export const useEstadoChaveEmail = () =>
  useQuery({
    queryKey: qk.estadoChaveEmail.all(),
    queryFn: async (): Promise<EstadoChaveEmail[]> => {
      const { data, error } = await supabase.rpc('alertas_email_sem_chave');
      if (error) throw error;
      return (data ?? []) as EstadoChaveEmail[];
    },
    staleTime: 60000,
  });
