import { logger } from '@/utils/logger';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Alert } from '@/types';
import { toast } from 'sonner';
import { toastErroComRetry } from '@/lib/toastErroComRetry';
import { useAlertsRealtime } from './useRealtimeSubscriptions';
import { useAuth } from '@/hooks/useAuth';
import { qk } from '@/lib/queryKeys';
import {
  acknowledgeAlert,
  dismissAlert,
  fetchActiveAlerts,
  fetchAlertById,
  markAlertAsRead,
  markAlertAsUnread,
  markAllAlertsAsRead,
  restoreAlert,
} from '@/services/alerts';

export { fetchActiveAlerts, fetchAlertById };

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

export function useAlertById(id: string | null) {
  return useQuery({
    queryKey: ['alerts', 'detail', id],
    queryFn: () => fetchAlertById(id as string),
    enabled: Boolean(id),
    staleTime: 30000,
  });
}

/** Mesma estrategia do pedido: usa o que ja esta na lista e so vai ao banco
 *  quando o id nao esta entre os carregados. */
export function useAlertaPorId(
  id: string | null,
  lista: Alert[] | undefined,
): { alerta: Alert | null; buscando: boolean; naoEncontrado: boolean } {
  const naLista = id && lista ? lista.find((a) => a.id === id) ?? null : null;
  const { data: doBanco } = useAlertById(id && !naLista ? id : null);

  if (!id) return { alerta: null, buscando: false, naoEncontrado: false };
  if (naLista) return { alerta: naLista, buscando: false, naoEncontrado: false };
  if (doBanco === undefined) return { alerta: null, buscando: true, naoEncontrado: false };
  return doBanco
    ? { alerta: doBanco, buscando: false, naoEncontrado: false }
    : { alerta: null, buscando: false, naoEncontrado: true };
}

export function useAlertActions() {
  const queryClient = useQueryClient();

  const dismissMutation = useMutation({
    mutationFn: dismissAlert,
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
    mutationFn: restoreAlert,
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
    mutationFn: markAlertAsRead,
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
    mutationFn: markAlertAsUnread,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.activeAlerts.all() });
    },
    onError: (error, alertId) => {
      logger.error('Error marking alert as unread:', error);
      toastErroComRetry('Falha ao desfazer a leitura do alerta.', undefined, () => markAsUnreadMutation.mutate(alertId));
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: markAllAlertsAsRead,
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
    mutationFn: acknowledgeAlert,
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

