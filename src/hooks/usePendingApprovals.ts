import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { qk } from '@/lib/queryKeys';
import {
  fetchPendingApprovals,
  fetchApprovalHistory,
  fetchApprovalStats,
  normalizarPagina,
  PENDING_PAGE_SIZE,
  type PendingApprovalsResult,
} from '@/services/drivers';

export { useApprovalActions } from './useApprovalActions';
export { fetchPendingApprovals, fetchApprovalHistory, fetchApprovalStats, PENDING_PAGE_SIZE };
export type { PendingApprovalsResult };

export function usePendingApprovals(page = 1) {
  const safePage = normalizarPagina(page);
  return useQuery({
    queryKey: ['pending-approvals', safePage],
    queryFn: () => fetchPendingApprovals(safePage),
    placeholderData: keepPreviousData,
    refetchInterval: 15000,
    refetchIntervalInBackground: false, staleTime: 5000,
  });
}

export function useApprovalHistory() {
  return useQuery({ queryKey: qk.approvalHistory.all(), queryFn: fetchApprovalHistory, staleTime: 30000 });
}

export function useApprovalStats(options?: { enabled?: boolean }) {
  return useQuery({ queryKey: qk.approvalStats.all(), queryFn: fetchApprovalStats, refetchInterval: 30000,
    refetchIntervalInBackground: false, staleTime: 10000, enabled: options?.enabled ?? true });
}
