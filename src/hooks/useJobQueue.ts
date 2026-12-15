// Job Queue Hook - le a fila real (public.job_queue), consumida pelo job-worker.
// Nao usa mais tabelas-proxy: os numeros da tela refletem o que de fato esta
// pendente, processando ou falhando. job_queue_processing_log guarda o historico
// de cada rodada do worker.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { qk } from '@/lib/queryKeys';

interface QueueStatistics {
  totalPending: number;
  totalProcessing: number;
  totalCompletedLastHour: number;
  totalFailedLastHour: number;
  avgProcessingTimeSeconds: number;
  oldestPendingMinutes: number;
}

interface JobQueueItem {
  id: string;
  type: string;
  payload: unknown;
  status: string;
  attempts: number;
  maxAttempts: number;
  errorMessage?: string;
  priority: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  nextRetryAt?: string;
}

type JobPayload = {
  deal_id?: number;
  order_id?: string;
  driver_id?: string;
  alert_type?: string;
  message?: string;
  [key: string]: unknown;
};

/**
 * Hook para monitorar estatísticas da fila de jobs
 * Usa dados reais de webhook_events, driver_evaluations e bitrix24_sync
 */
export const useQueueStatistics = () => {
  return useQuery({
    queryKey: qk.queueStatistics.all(),
    queryFn: async (): Promise<QueueStatistics> => {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

      const contar = (status: string, desde?: string, ate?: string) => {
        let query = supabase
          .from('job_queue')
          .select('id', { count: 'exact', head: true })
          .eq('status', status);
        if (desde && ate) query = query.gte('completed_at', desde).lt('completed_at', ate);
        return query;
      };

      // Ultimas 24h para o tempo medio: a fila pode ficar horas sem rodar e uma
      // janela de 1h devolveria sempre "-".
      const vinteQuatroHorasAtras = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

      const [pending, processing, completed, failed, maisAntigo, recentes] = await Promise.all([
        contar('PENDING'),
        contar('PROCESSING'),
        contar('COMPLETED', oneHourAgo, now.toISOString()),
        contar('FAILED', oneHourAgo, now.toISOString()),
        supabase
          .from('job_queue')
          .select('created_at')
          .eq('status', 'PENDING')
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('job_queue')
          .select('started_at, completed_at')
          .eq('status', 'COMPLETED')
          .not('started_at', 'is', null)
          .not('completed_at', 'is', null)
          .gte('completed_at', vinteQuatroHorasAtras)
          .limit(500),
      ]);

      const primeiroErro = pending.error || processing.error || completed.error || failed.error;
      if (primeiroErro) throw primeiroErro;

      let oldestPendingMinutes = 0;
      const criadoEm = maisAntigo.data?.created_at;
      if (criadoEm) {
        oldestPendingMinutes = Math.max(
          0,
          Math.floor((now.getTime() - new Date(criadoEm).getTime()) / 60000)
        );
      }

      const duracoes = (recentes.data ?? [])
        .map((job) =>
          (new Date(job.completed_at!).getTime() - new Date(job.started_at!).getTime()) / 1000
        )
        .filter((segundos) => Number.isFinite(segundos) && segundos >= 0);

      return {
        totalPending: pending.count || 0,
        totalProcessing: processing.count || 0,
        totalCompletedLastHour: completed.count || 0,
        totalFailedLastHour: failed.count || 0,
        avgProcessingTimeSeconds: duracoes.length
          ? duracoes.reduce((soma, d) => soma + d, 0) / duracoes.length
          : 0,
        oldestPendingMinutes,
      };
    },
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    staleTime: 5000,
  });
};

/**
 * Hook para listar jobs da fila
 * Combina dados de webhook_events, driver_evaluations e bitrix24_sync
 */
export const useJobQueue = (status?: string, limit = 50) => {
  return useQuery({
    queryKey: ['job-queue', status, limit],
    queryFn: async (): Promise<JobQueueItem[]> => {
      let query = supabase
        .from('job_queue')
        .select('attempts,completed_at,created_at,created_by,dedup_key,error_message,error_stack,id,max_attempts,metadata,next_retry_at,payload,priority,started_at,status,type,updated_at')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (status) query = query.eq('status', status);

      const { data, error } = await query;
      if (error) throw error;

      return (data ?? []).map((job) => ({
        id: job.id,
        type: job.type,
        payload: job.payload,
        status: job.status,
        attempts: job.attempts,
        maxAttempts: job.max_attempts,
        errorMessage: job.error_message || undefined,
        priority: job.priority,
        createdAt: job.created_at,
        updatedAt: job.updated_at,
        completedAt: job.completed_at || undefined,
        nextRetryAt: job.next_retry_at || undefined,
      }));
    },
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    staleTime: 2000,
  });
};

/**
 * Hook para adicionar job à fila
 * Grava direto em job_queue, a fila que o job-worker consome.
 */
export const useAddJob = () => {
  const queryClient = useQueryClient();

  const addJob = async (
    type: 'webhook' | 'notification' | 'evaluation' | 'sync_bitrix24' | 'cleanup',
    payload: JobPayload,
    priority = 5,
    maxAttempts = 3
  ): Promise<string> => {
    const { data, error } = await supabase
      .from('job_queue')
      .insert({ type, payload: payload as Json, priority, max_attempts: maxAttempts })
      .select('id')
      .single();

    if (error) throw error;

    queryClient.invalidateQueries({ queryKey: qk.jobQueue.all() });
    queryClient.invalidateQueries({ queryKey: qk.queueStatistics.all() });

    return data.id;
  };

  return { addJob };
};

/**
 * Hook para retry manual de job falhado
 *
 * Nao faz UPDATE direto: a policy de escrita de job_queue e so do service_role,
 * entao a tela falharia calada para admin/manager. A RPC `retry_job` e a dona do
 * reenvio manual: exige admin, aceita job FAILED/CANCELLED e reinicia o ciclo
 * (attempts = 0) para PENDING.
 *
 * A versao anterior chamava `mark_job_failed`, que e a RPC do job-worker: ela so
 * aceita status PROCESSING/PENDING (`WHERE status IN (...)`, devolvia false para
 * FAILED) e tem EXECUTE revogado de `authenticated`. Ou seja, o botao de Retry -
 * renderizado justamente para `status === 'FAILED'` - nunca funcionava.
 */
const MENSAGEM_RETRY: Record<string, string> = {
  sem_permissao: 'Apenas administradores podem reenviar um job.',
  nao_encontrado: 'Job não encontrado.',
  em_andamento: 'Este job ainda está em andamento e não precisa ser reenviado.',
};

export const useRetryJob = () => {
  const queryClient = useQueryClient();

  const retryJob = async (jobId: string): Promise<void> => {
    const { data, error } = await supabase.rpc('retry_job', { p_job_id: jobId });

    if (error) throw error;

    const resultado = data as { retried?: boolean; reason?: string } | null;
    if (!resultado?.retried) {
      throw new Error(
        MENSAGEM_RETRY[resultado?.reason ?? ''] ?? 'Não foi possível reenviar o job.'
      );
    }

    queryClient.invalidateQueries({ queryKey: qk.jobQueue.all() });
    queryClient.invalidateQueries({ queryKey: qk.queueStatistics.all() });
  };

  return { retryJob };
};

/**
 * Recarrega a fila: invalida os caches das consultas.
 *
 * NAO processa job nenhum - quem consome job_queue e o job-worker. A versao
 * anterior devolvia uma contagem zerada e a pagina exibia como se jobs
 * tivessem rodado.
 */
export const useProcessQueue = () => {
  const queryClient = useQueryClient();

  const processQueue = async (): Promise<void> => {
    // Invalida todos os caches relacionados
    await queryClient.invalidateQueries({ queryKey: qk.jobQueue.all() });
    await queryClient.invalidateQueries({ queryKey: qk.queueStatistics.all() });
    await queryClient.invalidateQueries({ queryKey: qk.webhookEvents.all() });
  };

  return { processQueue };
};
