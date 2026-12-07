import { logger } from '@/utils/logger';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { toast } from 'sonner';
import { RiskLevel } from '@/types/driver';
import type { DriverEvaluation, RiskFactor } from '@/types/driver';
import { assertEvaluation } from './useEvaluateDriver';
import { qk } from '@/lib/queryKeys';

/**
 * Espelho do INSERT de `driver_evaluations` feito por
 * `supabase/functions/evaluate-driver/index.ts:681-697` — a linha só existe porque
 * a avaliação passou pela edge; aqui não se recalcula risco no cliente.
 */

type EvaluationRow = Database['public']['Tables']['driver_evaluations']['Row'];

function mapRow(row: EvaluationRow): DriverEvaluation {
  return {
    id: row.id,
    driverId: row.driver_id,
    orderId: row.order_id ?? undefined,
    triggeredBy: row.triggered_by,
    approved: row.approved,
    requiresManual: row.requires_manual,
    autoBlocked: row.auto_blocked,
    riskScore: Number(row.risk_score),
    riskLevel: row.risk_level as RiskLevel,
    riskFactors: Array.isArray(row.risk_factors) ? (row.risk_factors as unknown as RiskFactor[]) : [],
    riskReasons: row.risk_reasons ?? [],
    totalDeliveries: row.total_deliveries ?? 0,
    completedDeliveries: row.completed_deliveries ?? 0,
    failureRate: Number(row.failure_rate ?? 0),
    incidentCount: row.incident_count ?? 0,
    recommendation: row.recommendation ?? undefined,
    actionRequired: row.action_required ?? undefined,
    evaluatedAt: new Date(row.evaluated_at),
    createdAt: new Date(row.created_at),
  };
}

async function fetchDriverEvaluations(driverId?: string): Promise<DriverEvaluation[]> {
  let query = supabase
    .from('driver_evaluations')
    .select('action_required,approved,auto_blocked,completed_deliveries,created_at,driver_id,evaluated_at,failure_rate,id,incident_count,order_id,recommendation,requires_manual,risk_factors,risk_level,risk_reasons,risk_score,total_deliveries,triggered_by')
    .order('evaluated_at', { ascending: false })
    .limit(100);

  if (driverId) query = query.eq('driver_id', driverId);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(mapRow);
}

async function fetchLatestEvaluation(driverId: string): Promise<DriverEvaluation | null> {
  const { data, error } = await supabase
    .from('driver_evaluations')
    .select('action_required,approved,auto_blocked,completed_deliveries,created_at,driver_id,evaluated_at,failure_rate,id,incident_count,order_id,recommendation,requires_manual,risk_factors,risk_level,risk_reasons,risk_score,total_deliveries,triggered_by')
    .eq('driver_id', driverId)
    .order('evaluated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data ? mapRow(data) : null;
}

export function useDriverEvaluations(driverId?: string) {
  return useQuery({
    queryKey: ['driver-evaluations', driverId ?? 'all'],
    queryFn: () => fetchDriverEvaluations(driverId),
    staleTime: 30_000,
  });
}

export function useLatestDriverEvaluation(driverId: string) {
  return useQuery({
    queryKey: ['driver-evaluation-latest', driverId],
    queryFn: () => fetchLatestEvaluation(driverId),
    enabled: !!driverId,
    staleTime: 30_000,
  });
}

/**
 * Reavalia um motorista a partir do histórico (sem pedido em andamento).
 * `orderId` é omitido de propósito: o CHECK do banco exige UUID quando presente.
 */
export function useCreateEvaluation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      driverId: string;
      driverName?: string;
      totalDeliveries?: number;
      completedDeliveries?: number;
      rating?: number;
    }) => {
      const { data, error } = await supabase.functions.invoke('evaluate-driver', {
        body: {
          driverId: input.driverId,
          triggeredBy: 'MANUAL',
          driverName: input.driverName,
          totalDeliveries: input.totalDeliveries,
          completedDeliveries: input.completedDeliveries,
          rating: input.rating,
        },
      });
      if (error) throw new Error(error.message || 'Erro ao avaliar motorista');
      return assertEvaluation(data);
    },
    onSuccess: (result, input) => {
      queryClient.invalidateQueries({ queryKey: qk.driverEvaluations.all() });
      queryClient.invalidateQueries({ queryKey: ['driver-evaluation-latest', input.driverId] });
      queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
      queryClient.invalidateQueries({ queryKey: qk.pendingApprovals.all() });

      const score = result.riskScore.toFixed(1);
      if (result.autoBlocked) {
        toast.error('Motorista Bloqueado', {
          description: `Risco ${score} (${result.riskLevel}) — ${result.recommendation}`,
        });
      } else if (result.requiresManualApproval) {
        toast.warning('Aprovação Manual Necessária', {
          description: `Risco ${score} (${result.riskLevel}) — ${result.recommendation}`,
        });
      } else {
        toast.success('Avaliação Registrada', {
          description: `Risco ${score} (${result.riskLevel}) — ${result.recommendation}`,
        });
      }
    },
    onError: (error: Error) => {
      logger.error('Error creating evaluation:', error);
      toast.error('Falha ao registrar avaliação.', { description: error.message });
    },
  });
}