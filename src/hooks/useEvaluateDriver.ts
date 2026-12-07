import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { qk } from '@/lib/queryKeys';

interface EvaluateDriverInput {
  driverId: string;
  orderId: string;
  driverName?: string;
  totalDeliveries?: number;
  completedDeliveries?: number;
  failedDeliveries?: number;
  cancelledDeliveries?: number;
  avgDelayMinutes?: number;
  rating?: number;
}

interface RiskFactor {
  name: string;
  score: number;
  weight: number;
  contribution: number;
  description: string;
}

/** Espelho de `EvaluationResult` em supabase/functions/evaluate-driver/index.ts:70-81.
 *  A edge devolve o objeto PLANO — não existe envelope `{ evaluation }`. */
export interface EvaluateDriverResult {
  approved: boolean;
  requiresManualApproval: boolean;
  autoBlocked: boolean;
  riskScore: number;
  riskLevel: string;
  riskFactors: RiskFactor[];
  riskReasons: string[];
  recommendation: string;
  actionRequired?: string;
}

/** Garante o contrato antes de usar: um desalinhamento vira erro legível, não TypeError. */
export function assertEvaluation(data: unknown): EvaluateDriverResult {
  const d = data as Partial<EvaluateDriverResult> | null;
  if (!d || typeof d.riskScore !== 'number' || typeof d.riskLevel !== 'string' || typeof d.approved !== 'boolean') {
    throw new Error('Resposta inesperada do avaliador de motoristas — avalie novamente ou verifique o status do motorista.');
  }
  return d as EvaluateDriverResult;
}

export function useEvaluateDriver() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: EvaluateDriverInput): Promise<EvaluateDriverResult> => {
      const { data, error } = await supabase.functions.invoke('evaluate-driver', {
        body: input,
      });

      if (error) {
        throw new Error(error.message || 'Erro ao avaliar motorista');
      }

      return assertEvaluation(data);
    },
    onSuccess: (evaluation, input) => {
      const driverName = input.driverName || 'Motorista';
      const score = evaluation.riskScore.toFixed(1);

      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: qk.driverEvaluations.all() });
      queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
      queryClient.invalidateQueries({ queryKey: qk.pendingApprovals.all() });
      queryClient.invalidateQueries({ queryKey: qk.activeAlerts.all() });

      // Show appropriate toast based on result
      if (evaluation.autoBlocked) {
        toast.error('Motorista Bloqueado', {
          description: `${driverName} foi bloqueado automaticamente. Risco: ${score} (${evaluation.riskLevel})`,
        });
      } else if (evaluation.requiresManualApproval) {
        toast.warning('Aprovação Manual Necessária', {
          description: `${driverName} requer aprovação manual (risco ${score}). ${evaluation.recommendation}`,
        });
      } else if (evaluation.approved) {
        toast.success('Motorista Aprovado', {
          description: `${driverName} aprovado automaticamente. Risco: ${evaluation.riskLevel} (${score})`,
        });
      }
    },
    onError: (error: Error) => {
      toast.error('Erro na Avaliação', {
        description: error.message,
      });
    },
  });
}

export function useEvaluateDriverOnAssignment() {
  const evaluateDriver = useEvaluateDriver();

  const evaluateOnAssignment = async (
    driverId: string,
    orderId: string,
    driverInfo?: {
      name?: string;
      totalDeliveries?: number;
      completedDeliveries?: number;
      failedDeliveries?: number;
      rating?: number;
    }
  ) => {
    return evaluateDriver.mutateAsync({
      driverId,
      orderId,
      driverName: driverInfo?.name,
      totalDeliveries: driverInfo?.totalDeliveries,
      completedDeliveries: driverInfo?.completedDeliveries,
      failedDeliveries: driverInfo?.failedDeliveries,
      rating: driverInfo?.rating,
    });
  };

  return {
    evaluateOnAssignment,
    isEvaluating: evaluateDriver.isPending,
    lastResult: evaluateDriver.data,
    error: evaluateDriver.error,
  };
}
