/**
 * KPIs de Performance agregados no banco.
 *
 * `fetchPeriodRange` baixa ate 20 paginas de 1000 linhas do periodo inteiro
 * para produzir seis numeros. A RPC `get_performance_por_periodo` entrega os
 * mesmos numeros com as mesmas regras de `onTimeRate.ts` e `deliveryDuration.ts`,
 * em uma consulta.
 *
 * O calculo no navegador continua: os cards sao filtrados por `buildPredicate`
 * (rota, motorista, status, veiculo), e uma RPC que recebesse todos esses
 * filtros teria de reproduzir cada um deles. Esta hook e o atalho para o caso
 * sem filtro — o mais comum, porque e o que abre a tela.
 */
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/utils/logger';
import type { PerformanceSummary } from './tipos';

type LinhaRpc = {
  total: number;
  completed: number;
  cancelled: number;
  avg_duration_minutes: number | null;
  avg_delay_minutes: number | null;
  on_time: number;
  measured: number;
  pod_required: number;
  pod_received: number;
};

const round1 = (v: number) => Math.round(v * 10) / 10;

function resumo(linha: LinhaRpc): PerformanceSummary {
  const total = Number(linha.total) || 0;
  const completed = Number(linha.completed) || 0;
  const cancelled = Number(linha.cancelled) || 0;
  const measured = Number(linha.measured) || 0;
  const podRequired = Number(linha.pod_required) || 0;
  const podReceived = Number(linha.pod_received) || 0;

  return {
    total,
    completed,
    cancelled,
    completionRate: total ? round1((completed / total) * 100) : 0,
    cancellationRate: total ? round1((cancelled / total) * 100) : 0,
    avgDuration: Number(linha.avg_duration_minutes) || 0,
    avgDelay: Number(linha.avg_delay_minutes) || 0,
    onTimeRate: measured ? round1((Number(linha.on_time) / measured) * 100) : 0,
    podComplianceRate: podRequired ? round1((podReceived / podRequired) * 100) : 0,
  };
}

export function usePerformanceAgregada(fromIso: string, toIso: string) {
  const [resumoAgregado, setResumoAgregado] = useState<PerformanceSummary | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let cancelado = false;
    setCarregando(true);

    supabase
      .rpc('get_performance_por_periodo', { p_from: fromIso, p_to: toIso })
      .then(({ data, error }) => {
        if (cancelado) return;
        if (error || !data) {
          // Falha na RPC nao derruba a tela: quem chama segue com o calculo
          // local sobre as linhas ja baixadas.
          if (error) logger.error('Erro ao agregar performance no banco:', error);
          setResumoAgregado(null);
          return;
        }
        const linha = (Array.isArray(data) ? data[0] : data) as LinhaRpc | undefined;
        setResumoAgregado(linha ? resumo(linha) : null);
      })
      .then(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [fromIso, toIso]);

  return { performance: resumoAgregado, carregando };
}
