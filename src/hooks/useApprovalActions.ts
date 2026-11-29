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

type Decision = 'APPROVE' | 'REJECT' | 'UNDO';

type DecideArgs = {
  approvalId: string;
  decision: Decision;
  driverStatus?: string;
  notes?: string;
  driverPatch?: Record<string, unknown>;
  expectedQueueStatus?: string;
  expectedDriverStatus?: string;
};

/**
 * Etapa 122 (M-043): fila e cadastro do motorista mudam na MESMA transacao, e
 * 
eviewed_by e gravado no servidor com auth.uid() (autor confiavel). A guarda
 * da etapa 094 continua: _expected_queue_status faz a decisao valer so para a
 * solicitacao ainda pendente e devolve ALREADY_DECIDED quando outro gestor decidiu.
 */
async function decideApproval(args: DecideArgs) {
  const { data, error } = await supabase.rpc('decide_driver_approval', {
    _approval_id: args.approvalId,
    _decision: args.decision,
    _driver_status: args.driverStatus ?? 'PENDING_APPROVAL',
    _notes: args.notes ?? null,
    _driver_patch: args.driverPatch ?? {},
    _expected_queue_status: args.expectedQueueStatus ?? 'PENDING',
    _expected_driver_status: args.expectedDriverStatus ?? 'PENDING_APPROVAL',
  });
  if (error) throw error;
  const result = data as { ok?: boolean; reason?: string } | null;
  if (result && result.ok === false && result.reason === ALREADY_DECIDED) {
    throw new ApprovalAlreadyDecidedError();
  }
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
      // O motorista so muda se estiver em PENDING_APPROVAL: impede aprovar quem
      // foi bloqueado ou posto em blacklist enquanto esperava na fila.
      await decideApproval({ approvalId, decision: 'APPROVE', driverStatus: 'APPROVED', notes });
      return { approvalId, driverId };
    },
    onMutate: ({ approvalId }) => optimisticRemove(approvalId),
    onSuccess: (data) => {
      invalidateAll();
      showUndoToast(`approve-${data.approvalId}`, 'Motorista aprovado com sucesso', async () => {
        try {
          await decideApproval({ approvalId: data.approvalId, decision: 'UNDO', expectedQueueStatus: 'APPROVED', expectedDriverStatus: 'APPROVED' });
        } catch (error) {
          logger.error('Error undoing approval:', error);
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
      await decideApproval({ approvalId, decision: 'REJECT', driverStatus: 'BLOCKED', notes: notes || 'Rejeitado manualmente' });
      return { approvalId, driverId };
    },
    onMutate: ({ approvalId }) => optimisticRemove(approvalId),
    onSuccess: (data) => {
      invalidateAll();
      showUndoToast(`reject-${data.approvalId}`, 'Motorista rejeitado', async () => {
        try {
          await decideApproval({ approvalId: data.approvalId, decision: 'UNDO', expectedQueueStatus: 'REJECTED', expectedDriverStatus: 'BLOCKED' });
        } catch (error) {
          logger.error('Error undoing rejection:', error);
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
    mutationFn: async ({ approvalId }: { approvalId: string; driverId: string }) => {
      await decideApproval({
        approvalId, decision: 'APPROVE', driverStatus: 'WHITELIST', notes: 'Adicionado a whitelist',
        driverPatch: { whitelisted: true, blacklisted: false, risk_level: 'LOW', risk_score: 0 },
      });
    },
    onSuccess: () => { invalidateAll(); toast.success('Motorista na Whitelist', { description: 'Aprovado automaticamente em pedidos futuros.' }); },
    onError: (error) => { logger.error('Error whitelisting:', error); toast.error('Falha ao adicionar à whitelist.'); },
  });

  const blacklistMutation = useMutation({
    mutationFn: async ({ approvalId, reason }: { approvalId: string; driverId: string; reason?: string }) => {
      await decideApproval({
        approvalId, decision: 'REJECT', driverStatus: 'BLACKLIST', notes: reason || 'Adicionado a blacklist',
        driverPatch: { blacklisted: true, whitelisted: false, risk_level: 'CRITICAL', risk_score: 10, blacklist_reason: reason || 'Bloqueado manualmente' },
      });
    },
    onSuccess: () => { invalidateAll(); toast.error('Motorista na Blacklist', { description: 'Motorista bloqueado permanentemente.' }); },
    onError: (error) => { logger.error('Error blacklisting:', error); toast.error('Falha ao adicionar à blacklist.'); },
  });

  return { approveMutation, rejectMutation, whitelistMutation, blacklistMutation };
}
