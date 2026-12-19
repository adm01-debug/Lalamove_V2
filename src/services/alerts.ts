import { logger } from '@/utils/logger';
import { supabase } from '@/integrations/supabase/client';
import type { Alert, AlertType } from '@/types';
import type { Database } from '@/integrations/supabase/types';

type AlertRow = Database['public']['Tables']['alerts']['Row'];

const ALERTS_COLUNAS = 'acknowledged_at,acknowledged_by,created_at,driver_id,escalated_at,escalation_level,id,is_dismissed,is_read,message,metadata,order_id,severity,title,type';

function mapAlert(alert: AlertRow): Alert {
  return {
    id: alert.id,
    type: alert.type as AlertType,
    severity: alert.severity as Alert['severity'],
    title: alert.title,
    message: alert.message,
    orderId: alert.order_id ?? undefined,
    driverId: alert.driver_id ?? undefined,
    isRead: alert.is_read ?? false,
    createdAt: new Date(alert.created_at),
    acknowledgedAt: alert.acknowledged_at ? new Date(alert.acknowledged_at) : undefined,
  };
}

export async function fetchActiveAlerts(): Promise<Alert[]> {
  const { data, error } = await supabase
    .from('alerts')
    .select(ALERTS_COLUNAS)
    .eq('is_dismissed', false)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    logger.error('Error fetching alerts:', error);
    throw error;
  }

  return (data || []).map(mapAlert);
}

/** UX-147: a lista de alertas ativos para em 20. Link direto para um alerta fora
 *  dessa janela (ou ja dispensado) precisa buscá-lo pelo id para abrir. */
export async function fetchAlertById(id: string): Promise<Alert | null> {
  const { data, error } = await supabase
    .from('alerts')
    .select(ALERTS_COLUNAS)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logger.error('Error fetching alert by id:', error);
    throw error;
  }

  return data ? mapAlert(data) : null;
}

export async function dismissAlert(alertId: string): Promise<void> {
  const { error } = await supabase
    .from('alerts')
    .update({ is_dismissed: true })
    .eq('id', alertId);
  if (error) throw error;
}

export async function restoreAlert(alertId: string): Promise<void> {
  const { error } = await supabase
    .from('alerts')
    .update({ is_dismissed: false })
    .eq('id', alertId);
  if (error) throw error;
}

export async function markAlertAsRead(alertId: string): Promise<void> {
  const { error } = await supabase
    .from('alerts')
    .update({ is_read: true })
    .eq('id', alertId);
  if (error) throw error;
}

export async function markAlertAsUnread(alertId: string): Promise<void> {
  const { error } = await supabase
    .from('alerts')
    .update({ is_read: false })
    .eq('id', alertId);
  if (error) throw error;
}

export async function markAllAlertsAsRead(): Promise<void> {
  const { error } = await supabase
    .from('alerts')
    .update({ is_read: true })
    .eq('is_dismissed', false)
    .eq('is_read', false);
  if (error) throw error;
}

export async function acknowledgeAlert(alertId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('acknowledge_alert', {
    p_alert_id: alertId,
  });
  if (error) throw error;
  return data as boolean;
}
