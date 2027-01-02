import { logger } from '@/utils/logger';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DriverApproval } from '@/types';
import { toast } from 'sonner';
import { showUndoToast } from './useGlobalUndo';
import { qk } from '@/lib/queryKeys';
import { AVISO_SEGUNDO_FATOR, ehFaltaDeSegundoFator } from '@/lib/writeGuard';
import {
  ApprovalAlreadyDecidedError,
  captureRiskState,
  classificarFila,
  decidirFila,
  desfazerDecisaoDaFila,
  desfazerDecisaoPermanente,
  type RiskState,
} from '@/services/drivers';

export { ApprovalAlreadyDecidedError };

export function useApprovalActions() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: qk.pendingApprovals.all() });
    queryClient.invalidateQueries({ queryKey: qk.approvalHistory.all() });
    queryClient.invalidateQueries({ queryKey: qk.approvalStats.all() });
    queryClient.invalidateQueries({ queryKey: qk.dashboardStats.all() });
    queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
  };

  const desfazerPermanente = async (
    approvalId: string,
    driverId: string,
    anterior: RiskState | null,
    statusDecidido: 'APPROVED' | 'REJECTED',
    statusPermanente: 'WHITELIST' | 'BLACKLIST',
  ) => {
    await desfazerDecisaoPermanente(approvalId, driverId, anterior, statusDecidido, statusPermanente);
    invalidateAll();
  };

  const optimisticRemove = async (approvalId: string) => {
    await queryClient.cancelQueries({ queryKey: qk.pendingApprovals.all() });
    const previousApprovals = queryClient.getQueryData<DriverApproval[]>(['pending-approvals']);
    queryClient.setQueryData<DriverApproval[]>(['pending-approvals'], (old = []) => old.filter(a => a.id !== approvalId));
    return { previousApprovals };
  };

  const rollback = (context: { previousApprovals?: DriverApproval[] } | undefined) => {
    if (context?.previousApprovals) {
      queryClient.setQueryData(['pending-approvals'], context.previousApprovals);
    }
  };

  const approveMutation = useMutation({
    mutationFn: async ({ approvalId, driverId, notes }: { approvalId: string; driverId: string; notes?: string }) => {
      await decidirFila('aprovar_motorista_da_fila', approvalId, notes || 'Aprovado manualmente');
      return { approvalId, driverId };
    },
    onMutate: ({ approvalId }) => optimisticRemove(approvalId),
    onSuccess: (data) => {
      invalidateAll();
      showUndoToast(`approve-${data.approvalId}`, 'Motorista aprovado com sucesso', async () => {
        // Etapa 094: o desfazer so devolve o motorista para a fila se ele ainda
        // estiver como este fluxo o deixou; WHITELIST/BLACKLIST continuam intactos.
        await desfazerDecisaoDaFila(data.approvalId, data.driverId, 'APPROVED', 'APPROVED');
        queryClient.invalidateQueries({ queryKey: qk.pendingApprovals.all() });
      });
    },
    onError: (error, _, context) => {
      rollback(context);
      if (error instanceof ApprovalAlreadyDecidedError) {
        toast.error('Esta solicitacao ja foi decidida por outro usuario.');
        invalidateAll();
        return;
      }
      if (ehFaltaDeSegundoFator(error)) {
        toast.error(AVISO_SEGUNDO_FATOR);
        return;
      }
      logger.error('Error approving:', error);
      toast.error('Falha ao aprovar o motorista. A solicitação continua na fila; tente novamente.');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ approvalId, driverId, notes }: { approvalId: string; driverId: string; notes?: string }) => {
      await decidirFila('rejeitar_motorista_da_fila', approvalId, notes || 'Rejeitado manualmente');
      return { approvalId, driverId };
    },
    onMutate: ({ approvalId }) => optimisticRemove(approvalId),
    onSuccess: (data) => {
      invalidateAll();
      showUndoToast(`reject-${data.approvalId}`, 'Motorista rejeitado', async () => {
        await desfazerDecisaoDaFila(data.approvalId, data.driverId, 'REJECTED', 'BLOCKED');
        queryClient.invalidateQueries({ queryKey: qk.pendingApprovals.all() });
      });
    },
    onError: (error, _, context) => {
      rollback(context);
      if (error instanceof ApprovalAlreadyDecidedError) {
        toast.error('Esta solicitacao ja foi decidida por outro usuario.');
        invalidateAll();
        return;
      }
      if (ehFaltaDeSegundoFator(error)) {
        toast.error(AVISO_SEGUNDO_FATOR);
        return;
      }
      logger.error('Error rejecting:', error);
      toast.error('Falha ao rejeitar o motorista. A solicitação continua na fila; tente novamente.');
    },
  });

  const whitelistMutation = useMutation({
    mutationFn: async ({ approvalId, driverId }: { approvalId: string; driverId: string }) => {
      const anterior = await captureRiskState(driverId);
      await classificarFila({
        p_approval_id: approvalId,
        p_queue_status: 'APPROVED',
        p_driver_status: 'WHITELIST',
        p_risk_level: 'LOW',
        p_risk_score: 0,
        p_notes: 'Adicionado à whitelist',
        p_blacklist_reason: null,
        p_whitelisted: true,
      });
      return { approvalId, driverId, anterior };
    },
    onMutate: ({ approvalId }) => optimisticRemove(approvalId),
    onSuccess: (data) => {
      invalidateAll();
      // Etapa 189: whitelist e blacklist sao permanentes, mas nao precisam ser
      // irreversiveis — o revisor apontou que quem clica errado nao tinha volta.
      showUndoToast(`whitelist-${data.approvalId}`, 'Motorista na Whitelist', () =>
        desfazerPermanente(data.approvalId, data.driverId, data.anterior, 'APPROVED', 'WHITELIST'),
      );
    },
    onError: (error, _, context) => {
      rollback(context);
      if (error instanceof ApprovalAlreadyDecidedError) {
        toast.error('Esta solicitacao ja foi decidida por outro usuario.');
        invalidateAll();
        return;
      }
      logger.error('Error whitelisting:', error);
      toast.error('Falha ao adicionar à whitelist.');
    },
  });

  const blacklistMutation = useMutation({
    mutationFn: async ({ approvalId, driverId, reason }: { approvalId: string; driverId: string; reason?: string }) => {
      const anterior = await captureRiskState(driverId);
      const motivo = reason || 'Bloqueado manualmente';
      await classificarFila({
        p_approval_id: approvalId,
        p_queue_status: 'REJECTED',
        p_driver_status: 'BLACKLIST',
        p_risk_level: 'CRITICAL',
        p_risk_score: 10,
        p_notes: reason || 'Adicionado à blacklist',
        p_blacklist_reason: motivo,
        p_whitelisted: false,
      });
      return { approvalId, driverId, anterior };
    },
    onMutate: ({ approvalId }) => optimisticRemove(approvalId),
    onSuccess: (data) => {
      invalidateAll();
      showUndoToast(`blacklist-${data.approvalId}`, 'Motorista na Blacklist', () =>
        desfazerPermanente(data.approvalId, data.driverId, data.anterior, 'REJECTED', 'BLACKLIST'),
      );
    },
    onError: (error, _, context) => {
      rollback(context);
      if (error instanceof ApprovalAlreadyDecidedError) {
        toast.error('Esta solicitacao ja foi decidida por outro usuario.');
        invalidateAll();
        return;
      }
      logger.error('Error blacklisting:', error);
      toast.error('Falha ao adicionar à blacklist.');
    },
  });

  return { approveMutation, rejectMutation, whitelistMutation, blacklistMutation };
}
