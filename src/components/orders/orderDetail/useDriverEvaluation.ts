import { useState } from 'react';
import { toast } from 'sonner';
import { logger } from '@/utils/logger';
import type { Order } from '@/types';
import { useEvaluateDriver } from '@/hooks/useEvaluateDriver';

export function useDriverEvaluation(order: Order | null) {
  const evaluateDriver = useEvaluateDriver();
  const [evaluationResult, setEvaluationResult] = useState<{
    riskScore: number;
    riskLevel: string;
    approved: boolean;
    recommendation: string;
  } | null>(null);

  const handleEvaluateDriver = async () => {
    const driverId = order?.driverId;
    if (!driverId) return;

    try {
      const result = await evaluateDriver.mutateAsync({
        driverId,
        orderId: order!.id,
        driverName: order!.driverName,
      });

      setEvaluationResult({
        riskScore: result.riskScore,
        riskLevel: result.riskLevel,
        approved: result.approved,
        recommendation: result.recommendation,
      });
    } catch (error) {
      logger.error('Failed to evaluate driver:', error);
      toast.error('Erro na Avaliação', {
        description:
          error instanceof Error ? error.message : 'Não foi possível avaliar o motorista.',
      });
    }
  };

  return { evaluateDriver, evaluationResult, handleEvaluateDriver };
}
