import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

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

interface RiskAnalysis {
  score: number;
  level: string;
  factors: RiskFactor[];
  reasons: string[];
}

interface EvaluationResult {
  success: boolean;
  evaluation: {
    approved: boolean;
    requiresManualApproval: boolean;
    autoBlocked: boolean;
    riskAnalysis: RiskAnalysis;
    recommendation: string;
    actionRequired?: string;
  };
  driver: {
    id: string;
    name: string;
    status: string;
    riskScore: number;
    riskLevel: string;
  };
  approvalRequestId?: string;
  alertId?: string;
}

/** Formato devolvido por instalacoes com a edge `evaluate-driver` anterior. */
interface FlatEvaluationResponse {
  approved?: boolean;
  requiresManualApproval?: boolean;
  autoBlocked?: boolean;
  riskScore?: number;
  riskLevel?: string;
  riskFactors?: RiskFactor[];
  riskReasons?: string[];
  recommendation?: string;
  actionRequired?: string;
}

/**
 * `evaluate-driver` devolve o envelope `{ evaluation, driver }` desde a etapa
 * 070 do plano de QA. Instalacoes ainda com a versao antiga da edge respondem
 * o `EvaluationResult` achatado, sem `evaluation` nem `driver` — sem esta
 * traducao o hook estourava TypeError em `evaluation.autoBlocked` e o operador
 * nao via score, bloqueio nem aviso de aprovacao manual.
 */
export function normalizeEvaluationResponse(
  data: EvaluationResult | FlatEvaluationResponse | null | undefined,
  input: EvaluateDriverInput,
): EvaluationResult {
  if (data && typeof data === 'object' && 'evaluation' in data && data.evaluation) {
    return data as EvaluationResult;
  }

  const flat = (data ?? {}) as FlatEvaluationResponse;
  const score = flat.riskScore ?? 0;
  const level = flat.riskLevel ?? 'UNKNOWN';

  return {
    success: true,
    evaluation: {
      approved: Boolean(flat.approved),
      requiresManualApproval: Boolean(flat.requiresManualApproval),
      autoBlocked: Boolean(flat.autoBlocked),
      riskAnalysis: {
        score,
        level,
        factors: flat.riskFactors ?? [],
        reasons: flat.riskReasons ?? [],
      },
      recommendation: flat.recommendation ?? '',
      actionRequired: flat.actionRequired,
    },
    driver: {
      id: input.driverId,
      name: input.driverName ?? 'Motorista',
      status: flat.autoBlocked ? 'BLACKLIST' : 'ACTIVE',
      riskScore: score,
      riskLevel: level,
    },
  };
}

export function useEvaluateDriver() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: EvaluateDriverInput): Promise<EvaluationResult> => {
      const { data, error } = await supabase.functions.invoke('evaluate-driver', {
        body: input,
      });

      if (error) {
        throw new Error(error.message || 'Erro ao avaliar motorista');
      }

      return normalizeEvaluationResponse(data, input);
    },
    onSuccess: (data) => {
      const { evaluation, driver } = data;
      
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['driver-evaluations'] });
      queryClient.invalidateQueries({ queryKey: ['drivers'] });
      queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['active-alerts'] });

      // Show appropriate toast based on result
      if (evaluation.autoBlocked) {
        toast.error('Motorista Bloqueado', {
          description: `${driver.name} foi bloqueado automaticamente. Risco: ${evaluation.riskAnalysis.score.toFixed(1)}`,
        });
      } else if (evaluation.requiresManualApproval) {
        toast.warning('Aprovação Manual Necessária', {
          description: `${driver.name} requer aprovação manual. ${evaluation.recommendation}`,
        });
      } else if (evaluation.approved) {
        toast.success('Motorista Aprovado', {
          description: `${driver.name} aprovado automaticamente. Risco: ${evaluation.riskAnalysis.level}`,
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
