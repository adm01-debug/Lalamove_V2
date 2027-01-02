/**
 * E167: dado de pessoa não se apaga. A linha inteira vai para o arquivo no banco
 * (função `arquivar_registro`), que confere o papel de quem pede.
 */
import { supabase } from '@/integrations/supabase/client';

export async function arquivarRegistro(
  tabela: 'contacts' | 'driver_incidents' | 'webhook_events' | 'alert_configurations' | 'notification_optouts',
  chave: string,
  semEfeito: string,
): Promise<void> {
  const { data, error } = await supabase.rpc('arquivar_registro', { p_tabela: tabela, p_chave: chave });
  if (error) throw error;
  // A regra que barra responde sem erro e com "falso": sem isto a tela diria que arquivou.
  if (data !== true) throw new Error(semEfeito);
}
