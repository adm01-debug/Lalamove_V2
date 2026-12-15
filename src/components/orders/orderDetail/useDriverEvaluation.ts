import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { logger } from '@/utils/logger';
import { supabase } from '@/integrations/supabase/client';
import { useEvaluateDriver, useEvaluateDriverOnAssignment } from '@/hooks/useEvaluateDriver';
import type { EvaluateDriverResult } from '@/hooks/useEvaluateDriver';
import type { Order } from '@/types';

interface ResultadoAvaliacao {
  riskScore: number;
  riskLevel: string;
  approved: boolean;
  recommendation: string;
}

function mapear(result: EvaluateDriverResult): ResultadoAvaliacao {
  return {
    riskScore: result.riskScore,
    riskLevel: result.riskLevel,
    approved: result.approved,
    recommendation: result.recommendation,
  };
}

/**
 * Avaliacao do motorista do pedido.
 *
 * Manual: botao na `DriverSection`.
 * Automatica na atribuicao (item 759): quando o pedido passa a ter motorista e
 * ainda nao existe avaliacao para aquele par (pedido, motorista), o hook avalia
 * uma unica vez. A guarda e dupla — o banco diz se ja existe e um ref impede
 * repetir a chamada no mesmo par enquanto a tela fica aberta.
 */
export function useDriverEvaluation(order: Order | null) {
  const evaluateDriver = useEvaluateDriver();
  const { evaluateOnAssignment } = useEvaluateDriverOnAssignment();
  const [evaluationResult, setEvaluationResult] = useState<ResultadoAvaliacao | null>(null);

  const driverId = order?.driverId ?? null;
  const orderId = order?.id ?? null;

  const { data: jaAvaliado, isLoading: verificando } = useQuery({
    queryKey: ['driver-evaluation-existe', orderId, driverId],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase
        .from('driver_evaluations')
        .select('id')
        .eq('driver_id', driverId!)
        .eq('order_id', orderId!)
        .limit(1);
      if (error) throw error;
      return (data ?? []).length > 0;
    },
    enabled: !!orderId && !!driverId,
    staleTime: 30_000,
  });

  const autoAvaliado = useRef<string | null>(null);

  useEffect(() => {
    if (!driverId || !orderId || !order?.driverName) return;
    if (verificando || jaAvaliado !== false) return;
    const chave = `${orderId}:${driverId}`;
    if (autoAvaliado.current === chave) return;
    autoAvaliado.current = chave;
    void evaluateOnAssignment(driverId, orderId, { name: order.driverName });
  }, [driverId, orderId, order?.driverName, verificando, jaAvaliado, evaluateOnAssignment]);

  const handleEvaluateDriver = async () => {
    if (!driverId || !orderId) return;

    try {
      const result = await evaluateDriver.mutateAsync({
        driverId,
        orderId,
        driverName: order?.driverName,
      });

      setEvaluationResult(mapear(result));
    } catch (error) {
      logger.error('Failed to evaluate driver:', error);
      toast.error('Erro na Avaliação', {
        description:
          error instanceof Error ? error.message : 'Não foi possível avaliar o motorista.',
      });
    }
  };

  // A avaliacao automatica nao passa pelo `setEvaluationResult`; ela aparece
  // pelo proprio dado da mutation, evitando setState dentro de effect.
  const automatico = evaluateDriver.data ? mapear(evaluateDriver.data) : null;

  return {
    evaluateDriver,
    evaluationResult: evaluationResult ?? automatico,
    handleEvaluateDriver,
  };
}
