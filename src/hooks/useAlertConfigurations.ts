import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { toastErroComRetry } from '@/lib/toastErroComRetry';
import { exigirLinhasGravadas } from '@/lib/writeGuard';
import type { Database, Json } from '@/integrations/supabase/types';
import { qk } from '@/lib/queryKeys';
import type { AlertType } from '@/types';

type AlertConfigInsert = Database['public']['Tables']['alert_configurations']['Insert'];
type AlertConfigUpdate = Database['public']['Tables']['alert_configurations']['Update'];

/** Etapa 191 (M-096): o formulario mandou salvar sobre uma versao que ja mudou. */
export class AlertConfigConflictError extends Error {
  constructor() {
    super('ALERT_CONFIG_CONFLICT');
    this.name = 'AlertConfigConflictError';
  }
}

export interface AlertConfiguration {
  id: string;
  alert_type: AlertType;
  name: string | null;
  channel: string;
  is_enabled: boolean | null;
  message_template: string | null;
  notify_whatsapp: boolean | null;
  notify_email: boolean | null;
  notify_slack: boolean | null;
  notify_n8n_webhook: boolean | null;
  notify_sms: boolean | null;
  // Canal Zapp (grupos de trabalho da Promo): o aviso a colaborador sai pelo
  // Zapp Web V2.
  notify_zapp_group: boolean;
  whatsapp_numbers: string[] | null;
  email_addresses: string[] | null;
  slack_channels: string[] | null;
  sms_numbers: string[] | null;
  zapp_group_jids: string[];
  // Colaborador (DP): contato individual no WhatsApp do Zapp Web V2 — telefone
  // com DDI, e-mail do colaborador (telefone sai do espelho do DP) ou JID de grupo.
  notify_zapp_message: boolean;
  zapp_recipients: string[] | null;
  n8n_webhook_url: string | null;
  min_interval_seconds: number | null;
  dedup_window_seconds: number;
  escalation_enabled: boolean;
  escalation_after_seconds: number;
  escalation_email_addresses: string[] | null;
  escalation_whatsapp_numbers: string[] | null;
  escalation_slack_channels: string[] | null;
  fallback_channel: string | null;
  fallback_recipients: string[] | null;
  conditions: Json | null;
  created_at: string;
  updated_at: string;
}

async function fetchAlertConfigurations(): Promise<AlertConfiguration[]> {
  const { data, error } = await supabase
    .from('alert_configurations_operator_view')
    .select(`alert_type,channel,conditions,config,created_at,created_by,\
dedup_window_seconds,email_addresses,escalation_after_seconds,escalation_email_addresses,\
escalation_enabled,escalation_slack_channels,escalation_whatsapp_numbers,fallback_channel,\
fallback_recipients,id,is_enabled,message_template,min_interval_seconds,n8n_webhook_url,name,\
notify_email,notify_n8n_webhook,notify_slack,notify_sms,notify_whatsapp,\
notify_zapp_group,notify_zapp_message,recipients,slack_channels,sms_numbers,updated_at,\
whatsapp_numbers,zapp_group_jids,zapp_recipients`)
    .order('alert_type');

  if (error) throw error;
  return (data || []) as AlertConfiguration[];
}

async function updateAlertConfiguration(
  id: string, 
  updates: Partial<Omit<AlertConfiguration, 'id' | 'created_at' | 'alert_type'>>,
  /** Etapa 191: `updated_at` que o formulario carregou. Se o banco tiver outro,
   *  outra aba salvou primeiro e este update nao pode sobrescrever. */
  esperadoUpdatedAt?: string | null,
): Promise<void> {
  const updateData: AlertConfigUpdate = { 
    ...updates, 
    updated_at: new Date().toISOString() 
  };
  
  let query = supabase
    .from('alert_configurations')
    .update(updateData)
    .eq('id', id);
  if (esperadoUpdatedAt) query = query.eq('updated_at', esperadoUpdatedAt);

  // `.select('id')`: o PostgREST nao informa linhas afetadas no update direto,
  // entao a trava so funciona conferindo o array devolvido.
  const { data, error } = await query.select('id');

  if (error) throw error;
  if (esperadoUpdatedAt && (!data || data.length === 0)) throw new AlertConfigConflictError();
  // Sem `updated_at` esperado nao havia conferencia: zero linha (policy barrada)
  // passava como sucesso. O guard levanta SemPermissaoError com a explicacao.
  if (!esperadoUpdatedAt) exigirLinhasGravadas(data, 'salvar esta configuracao de alerta');
}

async function createAlertConfiguration(
  config: Omit<AlertConfiguration, 'id' | 'created_at' | 'updated_at'>
): Promise<Pick<AlertConfiguration, 'id'>> {
  const insertData: AlertConfigInsert = {
    alert_type: config.alert_type,
    channel: config.channel,
    name: config.name,
    is_enabled: config.is_enabled,
    message_template: config.message_template,
    notify_whatsapp: config.notify_whatsapp,
    notify_email: config.notify_email,
    notify_slack: config.notify_slack,
    notify_n8n_webhook: config.notify_n8n_webhook,
    notify_zapp_group: config.notify_zapp_group,
    zapp_group_jids: config.zapp_group_jids,
    notify_zapp_message: config.notify_zapp_message,
    zapp_recipients: config.zapp_recipients,
    whatsapp_numbers: config.whatsapp_numbers,
    email_addresses: config.email_addresses,
    slack_channels: config.slack_channels,
    n8n_webhook_url: config.n8n_webhook_url,
    min_interval_seconds: config.min_interval_seconds,
    dedup_window_seconds: config.dedup_window_seconds,
    escalation_enabled: config.escalation_enabled,
    escalation_after_seconds: config.escalation_after_seconds,
    escalation_email_addresses: config.escalation_email_addresses,
    escalation_whatsapp_numbers: config.escalation_whatsapp_numbers,
    escalation_slack_channels: config.escalation_slack_channels,
    fallback_channel: config.fallback_channel,
    fallback_recipients: config.fallback_recipients,
    conditions: config.conditions,
  };

  // `.select('id')`: com a tabela fechada para leitura, o retorno do insert so
  // pode pedir coluna liberada; o resto da linha a tela le da visao.
  const { data, error } = await supabase
    .from('alert_configurations')
    .insert(insertData)
    .select('id')
    .single();

  if (error) throw error;
  return data as Pick<AlertConfiguration, 'id'>;
}

async function deleteAlertConfiguration(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('alert_configurations')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) throw error;
  exigirLinhasGravadas(data, 'excluir esta configuração de alerta');
}

export function useAlertConfigurations() {
  return useQuery({
    queryKey: qk.alertConfigurations.all(),
    queryFn: fetchAlertConfigurations,
    staleTime: 60 * 60 * 1000, // 1 hour
  });
}

export function useUpdateAlertConfiguration() {
  const queryClient = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: ({ id, updates, esperadoUpdatedAt }: {
      id: string;
      updates: Partial<AlertConfiguration>;
      esperadoUpdatedAt?: string | null;
    }) => updateAlertConfiguration(id, updates, esperadoUpdatedAt),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.alertConfigurations.all() });
      toast.success('Configuração atualizada', {
        description: 'A configuração de alerta foi salva com sucesso.',
      });
    },
    onError: (error, variables) => {
      if (error instanceof AlertConfigConflictError) {
        // Recarrega para o gestor ver o que a outra aba salvou antes de tentar de novo.
        queryClient.invalidateQueries({ queryKey: qk.alertConfigurations.all() });
        toast.error('Outra pessoa alterou esta configuração', {
          description: 'Os dados na tela foram atualizados. Confira e salve de novo se necessário.',
        });
        return;
      }
      toastErroComRetry('Erro ao atualizar', error.message, () => updateMutation.mutate(variables));
    },
  });

  return updateMutation;
}

export function useCreateAlertConfiguration() {
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: createAlertConfiguration,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.alertConfigurations.all() });
      toast.success('Configuração criada', {
        description: 'Nova configuração de alerta criada com sucesso.',
      });
    },
    onError: (error, variables) => {
      toastErroComRetry('Erro ao criar', error.message, () => createMutation.mutate(variables));
    },
  });

  return createMutation;
}

export function useDeleteAlertConfiguration() {
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: deleteAlertConfiguration,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.alertConfigurations.all() });
      toast.success('Configuração excluída', {
        description: 'A configuração foi removida com sucesso.',
      });
    },
    onError: (error, id) => {
      toastErroComRetry('Erro ao excluir', error.message, () => deleteMutation.mutate(id));
    },
  });

  return deleteMutation;
}
