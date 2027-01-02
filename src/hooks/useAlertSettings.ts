import { logger } from '@/utils/logger';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { TablesInsert } from '@/integrations/supabase/types';
import { toast } from 'sonner';
import { toastErroComRetry } from '@/lib/toastErroComRetry';
import { ALERT_RULE_CHANNEL, pickAlertRuleRows } from '@/lib/alertRuleChannel';
import { exigirLinhasGravadas } from '@/lib/writeGuard';

export interface AlertSettings {
  stopped_alert_enabled: boolean;
  stopped_alert_minutes: number;
  stopped_critical_minutes: number;
  off_route_alert_enabled: boolean;
  late_delivery_alert_enabled: boolean;
  late_delivery_minutes: number;
}

/**
 * Etapa 265: o `min` do slider so limita a interacao — o valor em memoria podia
 * ficar invertido (critico < aviso) e o Salvar gravava a combinacao incoerente,
 * tirando o sentido da escalada de severidade. Manter sempre critico > aviso,
 * restrito as duas chaves de motorista parado.
 */
export function normalizeStoppedPair<K extends keyof AlertSettings>(
  prev: AlertSettings,
  key: K,
  value: AlertSettings[K],
): AlertSettings {
  const next = { ...prev, [key]: value };
  if (key === 'stopped_alert_minutes') {
    next.stopped_critical_minutes = Math.max(prev.stopped_critical_minutes, (value as number) + 1);
  }
  if (key === 'stopped_critical_minutes') {
    next.stopped_alert_minutes = Math.min(prev.stopped_alert_minutes, (value as number) - 1);
  }
  return next;
}

export const defaultAlertSettings: AlertSettings = {
  stopped_alert_enabled: true,
  stopped_alert_minutes: 5,
  stopped_critical_minutes: 10,
  off_route_alert_enabled: true,
  late_delivery_alert_enabled: true,
  late_delivery_minutes: 15,
};

export function useAlertSettings() {
  const [settings, setSettings] = useState<AlertSettings>(defaultAlertSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      // O liga/desliga e os minutos vivem na linha do canal da regra
      // (in_app, a que este hook grava). Sem o filtro, um alerta com mais de
      // uma linha por canal exibia o toggle da linha errada.
      const { data, error } = await supabase
        .from('alert_configurations_operator_view')
        .select(`alert_type,channel,conditions,config,created_at,created_by,\
dedup_window_seconds,email_addresses,escalation_after_seconds,escalation_email_addresses,\
escalation_enabled,escalation_slack_channels,escalation_whatsapp_numbers,fallback_channel,\
fallback_recipients,id,is_enabled,message_template,min_interval_seconds,n8n_webhook_url,name,\
notify_email,notify_n8n_webhook,notify_slack,notify_sms,notify_whatsapp,\
recipients,slack_channels,sms_numbers,updated_at,whatsapp_numbers`)
        .eq('channel', ALERT_RULE_CHANNEL);

      if (error) throw error;

      const configs = pickAlertRuleRows(data || []);
      const newSettings = { ...defaultAlertSettings };

      configs.forEach((config) => {
        const configData = config.config as Record<string, unknown> || {};
        switch (config.alert_type) {
          case 'DRIVER_STOPPED':
            newSettings.stopped_alert_enabled = config.is_enabled ?? true;
            newSettings.stopped_alert_minutes = (configData.warning_minutes as number) || 5;
            newSettings.stopped_critical_minutes = (configData.critical_minutes as number) || 10;
            break;
          case 'ROUTE_DEVIATION':
            newSettings.off_route_alert_enabled = config.is_enabled ?? true;
            break;
          case 'LATE_DELIVERY':
            newSettings.late_delivery_alert_enabled = config.is_enabled ?? true;
            newSettings.late_delivery_minutes = (configData.threshold_minutes as number) || 15;
            break;
        }
      });

      setSettings(newSettings);
    } catch (error) {
      logger.error('Error fetching settings:', error);
      toast.error('Erro ao carregar configurações');
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      // Tipado com o Insert gerado: supabase-js >= 2.116 recusa a uniao
      // inferida dos tres literais (RejectExcessProperties).
      const configs: TablesInsert<'alert_configurations'>[] = [
        {
          alert_type: 'DRIVER_STOPPED' as const,
          channel: 'in_app',
          is_enabled: settings.stopped_alert_enabled,
          config: {
            warning_minutes: settings.stopped_alert_minutes,
            critical_minutes: settings.stopped_critical_minutes,
          },
        },
        {
          alert_type: 'ROUTE_DEVIATION' as const,
          channel: 'in_app',
          is_enabled: settings.off_route_alert_enabled,
          config: {},
        },
        {
          alert_type: 'LATE_DELIVERY' as const,
          channel: 'in_app',
          is_enabled: settings.late_delivery_alert_enabled,
          config: {
            threshold_minutes: settings.late_delivery_minutes,
          },
        },
      ];

      for (const config of configs) {
        const { data: existing, error: lookupError } = await supabase
          .from('alert_configurations_operator_view')
          .select('id')
          .eq('alert_type', config.alert_type)
          .eq('channel', config.channel)
          .maybeSingle();
        // Falha de leitura nao pode virar INSERT as cegas: com a chave unica
        // (alert_type, channel) isso quebra e o "salvo com sucesso" mente.
        if (lookupError) throw lookupError;

        if (existing) {
          const { data: linhas, error } = await supabase
            .from('alert_configurations')
            .update({
              is_enabled: config.is_enabled,
              config: config.config,
              updated_at: new Date().toISOString(),
            })
            // `.select('id')`: sem a leitura da tabela, o PostgREST so aceita
            // retorno de coluna liberada; o erro nao pode passar em silencio.
            .select('id');
          if (error) throw error;
          // Zero linha = policy barrou (falta de 2FA, por exemplo). Sem esta
          // checagem o toast dizia "salvas com sucesso" e o banco ficava igual.
          exigirLinhasGravadas(linhas, 'salvar as configuracoes de alerta');
        } else {
          const { data: linhas, error } = await supabase
            .from('alert_configurations')
            .insert(config)
            .select('id');
          if (error) throw error;
          exigirLinhasGravadas(linhas, 'criar a configuracao de alerta');
        }
      }

      toast.success('Configurações salvas com sucesso!');
      setHasChanges(false);
    } catch (error) {
      logger.error('Error saving settings:', error);
      toastErroComRetry('Erro ao salvar configurações', undefined, () => {
        void saveSettings();
      });
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = <K extends keyof AlertSettings>(key: K, value: AlertSettings[K]) => {
    setSettings(prev => normalizeStoppedPair(prev, key, value));
    setHasChanges(true);
  };

  const resetToDefaults = () => {
    setSettings(defaultAlertSettings);
    setHasChanges(true);
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  return { settings, loading, saving, hasChanges, saveSettings, updateSetting, resetToDefaults };
}
