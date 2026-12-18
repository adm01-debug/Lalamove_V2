import { logger } from '@/utils/logger';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Alert, AlertType } from '@/types';
import { toast } from 'sonner';
import { toastErroComRetry } from '@/lib/toastErroComRetry';
import { useAlertsRealtime } from './useRealtimeSubscriptions';
import type { Database } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';
import { qk } from '@/lib/queryKeys';

type AlertRow = Database['public']['Tables']['alerts']['Row'];

async function fetchActiveAlerts(): Promise<Alert[]> {
  const { data, error } = await supabase
    .from('alerts')
    .select('acknowledged_at,acknowledged_by,created_at,driver_id,escalated_at,escalation_level,id,is_dismissed,is_read,message,metadata,order_id,severity,title,type')
    .eq('is_dismissed', false)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    logger.error('Error fetching alerts:', error);
    throw error;
  }

  return (data || []).map((alert: AlertRow): Alert => ({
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
  }));
}

/**
 * Assinatura unica de alertas em tempo real. Chamada so em AppLayout (topo da
 * arvore autenticada); demais telas usam `useActiveAlerts` sem assinar, senao
 * o primeiro consumidor que desmonta derruba o canal dos outros.
 */
export function useAlertsRealtimeSubscription(enabled = true) {
  useAlertsRealtime(enabled);
}

export function useActiveAlerts(options?: { enabled?: boolean }) {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user);

  const query = useQuery({
    queryKey: qk.activeAlerts.all(),
    queryFn: fetchActiveAlerts,
    enabled: isAuthenticated && (options?.enabled ?? true),
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
    staleTime: 10000,
  });

  return query;
}

export function useAlertActions() {
  const queryClient = useQueryClient();

  const dismissMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from('alerts')
        .update({ is_dismissed: true })
        .eq('id', alertId);

      if (error) throw error;
    },
    onMutate: async (alertId) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: qk.activeAlerts.all() });
      const previousAlerts = queryClient.getQueryData<Alert[]>(['active-alerts']);
      
      queryClient.setQueryData<Alert[]>(['active-alerts'], (old = []) => {
        return old.filter(a => a.id !== alertId);
      });

      return { previousAlerts };
    },
    onError: (error, alertId, context) => {
      // Rollback on error
      if (context?.previousAlerts) {
        queryClient.setQueryData(['active-alerts'], context.previousAlerts);
      }
      // O alerta tem de aparecer no log: sem o id, um chamado que diga
      // "nao consigo dispensar" era impossivel de rastrear.
      logger.error('Error dismissing alert:', { error, alertId });
      toastErroComRetry('Falha ao dispensar alerta.', undefined, () => dismissMutation.mutate(alertId));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.dashboardStats.all() });
    },
  });

  // UX-131: desfazer o "dispensar" do sino. Sem isto, um clique errado tirava o
  // alerta da operação sem volta.
  const restoreMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from('alerts')
        .update({ is_dismissed: false })
        .eq('id', alertId);

      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.activeAlerts.all() });
      queryClient.invalidateQueries({ queryKey: qk.dashboardStats.all() });
    },
    onError: (error, alertId) => {
      logger.error('Error restoring alert:', error);
      toastErroComRetry('Falha ao restaurar alerta.', undefined, () => restoreMutation.mutate(alertId));
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from('alerts')
        .update({ is_read: true })
        .eq('id', alertId);

      if (error) throw error;
    },
    onMutate: async (alertId) => {
      await queryClient.cancelQueries({ queryKey: qk.activeAlerts.all() });
      const previousAlerts = queryClient.getQueryData<Alert[]>(['active-alerts']);
      
      queryClient.setQueryData<Alert[]>(['active-alerts'], (old = []) => {
        return old.map(a => a.id === alertId ? { ...a, isRead: true } : a);
      });

      return { previousAlerts };
    },
    onError: (error, alertId, context) => {
      if (context?.previousAlerts) {
        queryClient.setQueryData(['active-alerts'], context.previousAlerts);
      }
      logger.error('Error marking alert as read:', { error, alertId });
    },
    // Sem invalidate, o poll de 30s podia repor `is_read: false` de um alerta
    // que ja foi lido, e o sininho voltava a contar.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.activeAlerts.all() });
    },
  });

  const markAsUnreadMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from('alerts')
        .update({ is_read: false })
        .eq('id', alertId);

      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.activeAlerts.all() });
    },
    onError: (error, alertId) => {
      logger.error('Error marking alert as unread:', error);
      toastErroComRetry('Falha ao desfazer a leitura do alerta.', undefined, () => markAsUnreadMutation.mutate(alertId));
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('alerts')
        .update({ is_read: true })
        .eq('is_dismissed', false)
        .eq('is_read', false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.activeAlerts.all() });
      toast.success('Todos os alertas marcados como lidos.');
    },
    onError: (error) => {
      logger.error('Error marking all as read:', error);
      toastErroComRetry('Falha ao marcar alertas como lidos.', undefined, () => markAllAsReadMutation.mutate());
    },
  });

  // Acknowledge an alert — stops the automatic escalation worker from
  // re-notifying and records who acknowledged it (via RPC acknowledge_alert).
  const acknowledgeMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const { data, error } = await supabase.rpc('acknowledge_alert', {
        p_alert_id: alertId,
      });
      if (error) throw error;
      return data as boolean;
    },
    onSuccess: (alreadyAcknowledged) => {
      queryClient.invalidateQueries({ queryKey: qk.activeAlerts.all() });
      if (alreadyAcknowledged === false) {
        toast.info('Este alerta já havia sido reconhecido.');
        return;
      }
      toast.success('Alerta reconhecido. Escalonamento cancelado.');
    },
    onError: (error, alertId) => {
      logger.error('Error acknowledging alert:', error);
      toastErroComRetry('Falha ao reconhecer alerta.', undefined, () => acknowledgeMutation.mutate(alertId));
    },
  });

  return { dismissMutation, restoreMutation, markAsReadMutation, markAsUnreadMutation, markAllAsReadMutation, acknowledgeMutation };
}

