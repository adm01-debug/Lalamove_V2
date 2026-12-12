import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { qk } from '@/lib/queryKeys';

/**
 * Etapa 132 do plano de mensageria: mensagem manual do operador ao motorista.
 *
 * A edge `send-manual-message` responde 200 quando saiu, 409 quando a regra de
 * negocio barrou (opt-out, modo sombra, sem provedor...) e 502 quando o provedor
 * recusou. Os tres casos carregam `{ outcome, reason }` no body - inclusive os
 * de erro, por isso o body e lido do `FunctionsHttpError` em vez de virar
 * mensagem generica de HTTP.
 */
export interface ManualMessageResult {
  outcome: 'sent' | 'blocked' | 'failed';
  reason?: string;
  channel?: string | null;
  ledgerId?: string | null;
}

const MOTIVOS: Record<string, string> = {
  texto_vazio: 'Escreva a mensagem antes de enviar.',
  motorista_desconhecido: 'O motorista deste pedido nao esta mais no cadastro.',
  motorista_sem_telefone: 'O motorista nao tem telefone cadastrado para receber a mensagem.',
  opt_out: 'O motorista pediu para nao receber mensagens. O envio foi bloqueado.',
  modo_sombra:
    'O modo sombra esta ligado: a mensagem foi registrada, mas nao saiu para o motorista.',
  sem_provedor: 'Nenhum provedor de mensagem esta ligado nas configuracoes.',
  provedor_nao_configurado: 'O provedor escolhido nao esta configurado nas credenciais.',
  pedido_desconhecido: 'Pedido nao encontrado.',
  pedido_sem_motorista: 'Este pedido ainda nao tem motorista vinculado.',
  falha_no_envio: 'O provedor recusou a mensagem. Veja o codigo de erro na conversa.',
  erro_ao_ler_pedido: 'Nao foi possivel ler o pedido agora. Tente de novo.',
  erro_ao_ler_motorista: 'Nao foi possivel ler o motorista agora. Tente de novo.',
  erro_inesperado: 'Erro inesperado no envio. Tente de novo.',
};

/** Traduz o `reason` da edge para texto que o operador entende. */
export function traduzirMotivo(reason?: string): string {
  if (!reason) return 'Nao foi possivel enviar a mensagem.';
  return MOTIVOS[reason] ?? reason;
}

async function lerBody(error: unknown): Promise<ManualMessageResult | null> {
  if (!(error instanceof FunctionsHttpError)) return null;
  try {
    const body = (await error.context.json()) as ManualMessageResult | null;
    if (!body || typeof body !== 'object' || typeof body.outcome !== 'string') return null;
    return body;
  } catch {
    return null;
  }
}

export function useSendManualMessage(orderId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (text: string): Promise<ManualMessageResult> => {
      const { data, error } = await supabase.functions.invoke('send-manual-message', {
        body: { order_id: orderId, text },
      });
      if (error) {
        const blocked = await lerBody(error);
        if (blocked) return blocked;
        throw new Error(error.message || 'Falha ao chamar send-manual-message');
      }
      const resultado = data as ManualMessageResult | null;
      if (!resultado || typeof resultado.outcome !== 'string') {
        throw new Error('Resposta invalida de send-manual-message');
      }
      return resultado;
    },
    onSuccess: () => {
      if (orderId) void queryClient.invalidateQueries({ queryKey: qk.notifications.order(orderId) });
    },
  });
}
