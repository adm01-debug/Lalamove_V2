import { logger } from '@/utils/logger';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DriverApproval } from '@/types';
import { toast } from 'sonner';
import { showUndoToast } from './useGlobalUndo';

/**
 * Etapa 094 (A-055): a decisao vale so para a solicitacao ainda pendente.
 * `.eq('status', 'PENDING')` + `.select('id')` detectam que outro gestor
 * decidiu primeiro (0 linhas afetadas) em vez de sobrescrever em silencio.
 */
const ALREADY_DECIDED = 'ALREADY_DECIDED';

class ApprovalAlreadyDecidedError extends Error {
  constructor() {
    super(ALREADY_DECIDED);
  }
}

type QueueDecision = {
  status: 'APPROVED' | 'REJECTED';
  reviewed_at: string;
  decision_notes: string;
};

async function decideQueueItem(approvalId: string, patch: QueueDecision) {
  const { data, error } = await supabase.from('driver_approval_queue')
    .update(patch)
    .eq('id', approvalId)
    .eq('status', 'PENDING')
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new ApprovalAlreadyDecidedError();
}

export function useApprovalActions() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
    queryClient.invalidateQueries({ queryKey: ['approval-history'] });
    queryClient.invalidateQueries({ queryKey: ['approval-stats'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    queryClient.invalidateQueries({ queryKey: ['drivers'] });
  };

  const optimisticRemove = async (approvalId: string) => {
    await queryClient.cancelQueries({ queryKey: ['pending-approvals'] });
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
      await decideQueueItem(approvalId, { status: 'APPROVED', reviewed_at: new Date().toISOString(), decision_notes: notes || 'Aprovado manualmente' });
      // `.eq('status', 'PENDING_APPROVAL')` impede aprovar quem foi bloqueado
      // ou posto em blacklist enquanto a solicitacao esperava na fila.
      const { error: driverError } = await supabase.from('drivers')
        .update({ status: 'APPROVED' })
        .eq('id', driverId)
        .eq('status', 'PENDING_APPROVAL');
      if (driverError) throw driverError;
      return { approvalId, driverId };
    },
    onMutate: ({ approvalId }) => optimisticRemove(approvalId),
    onSuccess: (data) => {
      invalidateAll();
      showUndoToast(`approve-${data.approvalId}`, 'Motorista aprovado com sucesso', async () => {
        const { data: reaberta } = await supabase.from('driver_approval_queue')
          .update({ status: 'PENDING', reviewed_at: null, decision_notes: null })
          .eq('id', data.approvalId)
          .eq('status', 'APPROVED')
          .select('id');
        // Etapa 094: o desfazer so devolve o motorista para a fila se ele ainda
        // estiver como este fluxo o deixou; WHITELIST/BLACKLIST continuam intactos.
        if (reaberta && reaberta.length > 0) {
          await supabase.from('drivers')
            .update({ status: 'PENDING_APPROVAL' })
            .eq('id', data.driverId)
            .eq('status', 'APPROVED');
        }
        queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
      });
    },
    onError: (error, _, context) => {
      rollback(context);
      if (error instanceof ApprovalAlreadyDecidedError) {
        toast.error('Esta solicitacao ja foi decidida por outro usuario.');
        invalidateAll();
        return;
      }
      logger.error('Error approving:', error);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ approvalId, driverId, notes }: { approvalId: string; driverId: string; notes?: string }) => {
      await decideQueueItem(approvalId, { status: 'REJECTED', reviewed_at: new Date().toISOString(), decision_notes: notes || 'Rejeitado manualmente' });
      const { error: driverError } = await supabase.from('drivers')
        .update({ status: 'BLOCKED' })
        .eq('id', driverId)
        .eq('status', 'PENDING_APPROVAL');
      if (driverError) throw driverError;
      return { approvalId, driverId };
    },
    onMutate: ({ approvalId }) => optimisticRemove(approvalId),
    onSuccess: (data) => {
      invalidateAll();
      showUndoToast(`reject-${data.approvalId}`, 'Motorista rejeitado', async () => {
        const { data: reaberta } = await supabase.from('driver_approval_queue')
          .update({ status: 'PENDING', reviewed_at: null, decision_notes: null })
          .eq('id', data.approvalId)
          .eq('status', 'REJECTED')
          .select('id');
        if (reaberta && reaberta.length > 0) {
          await supabase.from('drivers')
            .update({ status: 'PENDING_APPROVAL' })
            .eq('id', data.driverId)
            .eq('status', 'BLOCKED');
        }
        queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
      });
    },
    onError: (error, _, context) => {
      rollback(context);
      if (error instanceof ApprovalAlreadyDecidedError) {
        toast.error('Esta solicitacao ja foi decidida por outro usuario.');
        invalidateAll();
        return;
      }
      logger.error('Error rejecting:', error);
    },
  });

  const whitelistMutation = useMutation({
    mutationFn: async ({ approvalId, driverId }: { approvalId: string; driverId: string }) => {
      await decideQueueItem(approvalId, { status: 'APPROVED', reviewed_at: new Date().toISOString(), decision_notes: 'Adicionado à whitelist' });
      const { error: driverError } = await supabase.from('drivers')
        .update({ status: 'WHITELIST', whitelisted: true, blacklisted: false, risk_level: 'LOW', risk_score: 0 })
        .eq('id', driverId)
        .eq('status', 'PENDING_APPROVAL');
      if (driverError) throw driverError;
    },
    onSuccess: () => { invalidateAll(); toast.success('Motorista na Whitelist', { description: 'Aprovado automaticamente em pedidos futuros.' }); },
    onError: (error) => { logger.error('Error whitelisting:', error); toast.error('Falha ao adicionar à whitelist.'); },
  });

  const blacklistMutation = useMutation({
    mutationFn: async ({ approvalId, driverId, reason }: { approvalId: string; driverId: string; reason?: string }) => {
      await decideQueueItem(approvalId, { status: 'REJECTED', reviewed_at: new Date().toISOString(), decision_notes: reason || 'Adicionado à blacklist' });
      const { error: driverError } = await supabase.from('drivers')
        .update({ status: 'BLACKLIST', blacklisted: true, whitelisted: false, risk_level: 'CRITICAL', risk_score: 10, blacklist_reason: reason || 'Bloqueado manualmente' })
        .eq('id', driverId)
        .eq('status', 'PENDING_APPROVAL');
      if (driverError) throw driverError;
    },
    onSuccess: () => { invalidateAll(); toast.error('Motorista na Blacklist', { description: 'Motorista bloqueado permanentemente.' }); },
    onError: (error) => { logger.error('Error blacklisting:', error); toast.error('Falha ao adicionar à blacklist.'); },
  });

  return { approveMutation, rejectMutation, whitelistMutation, blacklistMutation };
}
