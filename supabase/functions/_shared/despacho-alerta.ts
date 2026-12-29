/**
 * Item 846 da auditoria de 14/12: bloqueio, aprovacao, endereco e cancelamento
 * gravavam em `public.alerts` e paravam ali. O alerta so aparecia no painel e
 * o WhatsApp/e-mail dependia do escalonamento (`get_pending_escalations`), que
 * precisa de `escalation_enabled` e de espera — uma recusa na coleta podia
 * passar a noite sem ninguem saber.
 *
 * O despacho aqui NAO fura a configuracao do operador: so enfileira quando ja
 * existe linha ativa em `alert_configurations` para o tipo e com algum canal
 * ligado. Sem isso o alerta continua so no painel e o log diz o porque.
 */
/** Cliente Supabase como as edges o tipam; o generico do modulo e mais estreito. */

export interface AlertaDespachavel {
  id: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  driver_id?: string | null;
  order_id?: string | null;
  metadata?: Record<string, unknown> | null;
}

const CAMPOS_DE_CANAL = [
  'notify_whatsapp',
  'notify_sms',
  'notify_email',
  'notify_slack',
  'notify_zapp_group',
  'notify_zapp_message',
  'notify_n8n_webhook',
] as const;

/**
 * `true` quando o tipo tem configuracao ativa com pelo menos um canal ligado.
 * Erro de leitura conta como "nao despachar": repetir alerta por falha de
 * consulta e pior do que deixar so no painel.
 */
export async function tipoTemCanalAtivo(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  tipo: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from('alert_configurations')
    .select([...CAMPOS_DE_CANAL, 'is_enabled'].join(','))
    .eq('alert_type', tipo)
    .eq('is_enabled', true);
  if (error || !data) return false;
  return (data as unknown as Array<Record<string, unknown>>).some((linha) =>
    CAMPOS_DE_CANAL.some((campo) => linha[campo] === true)
  );
}

/**
 * Enfileira o envio do alerta recem gravado. Nunca lanca: falha de despacho nao
 * pode derrubar o bloqueio/aprovacao que ja aconteceu.
 *
 * Devolve o motivo quando nao despachou, util no log e nos testes.
 */
export async function despacharAlerta(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  alerta: AlertaDespachavel,
): Promise<{ despachado: boolean; motivo?: string }> {
  try {
    if (!(await tipoTemCanalAtivo(supabase, alerta.type))) {
      return {
        despachado: false,
        motivo: `sem canal ativo em alert_configurations para ${alerta.type}`,
      };
    }
    const { error } = await supabase.functions.invoke('send-notification', {
      body: {
        alert_id: alerta.id,
        type: alerta.type,
        severity: alerta.severity,
        title: alerta.title,
        message: alerta.message,
        driver_id: alerta.driver_id ?? null,
        order_id: alerta.order_id ?? null,
        metadata: alerta.metadata ?? {},
        dedup_key: `${alerta.type}:${alerta.driver_id ?? ''}:${alerta.order_id ?? ''}`,
      },
    });
    if (error) {
      return { despachado: false, motivo: `send-notification falhou: ${error.message}` };
    }
    return { despachado: true };
  } catch (erro) {
    return {
      despachado: false,
      motivo: `erro inesperado no despacho: ${erro instanceof Error ? erro.message : String(erro)}`,
    };
  }
}
