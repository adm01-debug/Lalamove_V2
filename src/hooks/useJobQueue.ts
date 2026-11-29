// Job Queue Hook — lê a fila real (`job_queue`) e o histórico de execuções
// (`job_queue_processing_log`). Antes lia tabelas-proxy (webhook_events,
// driver_evaluations, bitrix24_sync) e informava "Processando: 0" e
// "Tempo Médio: 2s" fixos, escondendo jobs realmente parados.

import { logger } from '@/utils/logger';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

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

/** `job_queue.payload` e do tipo `Json` gerado pelo Supabase; o payload do job e
 *  serializavel por definicao, entao a conversao existe so para o tipo. */
function comoJson(payload: JobPayload): Json {
  return payload as unknown as Json;
}

type JobType = 'webhook' | 'notification' | 'evaluation' | 'bitrix_sync' | 'email' | 'whatsapp' | 'slack' | 'lalamove_sync' | 'pod_fetch';

/** Média de (completed_at - started_at) em segundos, ignorando jobs sem marco. */
const mediaDeDuracao = (linhas: { started_at: string | null; completed_at: string | null }[]): number => {
  const duracoes = linhas
    .filter(l => l.started_at && l.completed_at)
    .map(l => (new Date(l.completed_at as string).getTime() - new Date(l.started_at as string).getTime()) / 1000)
    .filter(s => Number.isFinite(s) && s >= 0);
  if (duracoes.length === 0) return 0;
  return Math.round((duracoes.reduce((a, b) => a + b, 0) / duracoes.length) * 10) / 10;
};

/** Hook para monitorar estatísticas da fila de jobs real. */
export const useQueueStatistics = () => {
  return useQuery({
    queryKey: ['queue-statistics'],
    queryFn: async (): Promise<QueueStatistics> => {
      const umaHoraAtras = new Date(Date.now() - 60 * 60 * 1000).toISOString();

      const [pending, processing, completed, failed, maisAntigoPendente, recentesComTempo] = await Promise.all([
        supabase.from('job_queue').select('*', { count: 'exact', head: true }).eq('status', 'PENDING'),
        supabase.from('job_queue').select('*', { count: 'exact', head: true }).eq('status', 'PROCESSING'),
        supabase.from('job_queue').select('*', { count: 'exact', head: true }).eq('status', 'COMPLETED').gte('completed_at', umaHoraAtras),
        supabase.from('job_queue').select('*', { count: 'exact', head: true }).eq('status', 'FAILED').gte('completed_at', umaHoraAtras),
        supabase.from('job_queue').select('created_at').eq('status', 'PENDING').order('created_at', { ascending: true }).limit(1).maybeSingle(),
        supabase.from('job_queue').select('started_at, completed_at').eq('status', 'COMPLETED').gte('completed_at', umaHoraAtras).limit(500),
      ]);

      const erros = [pending, processing, completed, failed].map(r => r.error).filter(Boolean);
      if (erros.length > 0) throw erros[0];

      const maisAntigo = maisAntigoPendente.data?.created_at;
      return {
        totalPending: pending.count || 0,
        totalProcessing: processing.count || 0,
        totalCompletedLastHour: completed.count || 0,
        totalFailedLastHour: failed.count || 0,
        avgProcessingTimeSeconds: mediaDeDuracao(recentesComTempo.data || []),
        oldestPendingMinutes: maisAntigo ? Math.max(0, Math.floor((Date.now() - new Date(maisAntigo).getTime()) / 60000)) : 0,
      };
    },
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    staleTime: 5000,
  });
};

/** Hook para listar jobs da fila real, opcionalmente por status. */
export const useJobQueue = (status?: string, limit = 50) => {
  return useQuery({
    queryKey: ['job-queue', status, limit],
    queryFn: async (): Promise<JobQueueItem[]> => {
      let query = supabase
        .from('job_queue')
        .select('id, type, payload, status, attempts, max_attempts, error_message, priority, created_at, updated_at, completed_at, next_retry_at')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (status) query = query.eq('status', status);

      const { data, error } = await query;
      if (error) throw error;

      return (data || []).map(job => ({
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
 * Hook para adicionar job à fila real.
 * O worker (`job-worker`) consome por prioridade e tipo; `dedup_key` evita duplicidade
 * enquanto houver outro job aberto com a mesma chave.
 */
export const useAddJob = () => {
  const queryClient = useQueryClient();

  const { mutateAsync: addJob } = useMutation({
    mutationFn: async ({
      type,
      payload,
      priority = 5,
      maxAttempts = 3,
    }: {
      type: JobType;
      payload: JobPayload;
      priority?: number;
      maxAttempts?: number;
    }): Promise<string> => {
      const { data, error } = await supabase
        .from('job_queue')
        .insert({ type, payload: comoJson(payload), priority, max_attempts: maxAttempts })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-queue'] });
      queryClient.invalidateQueries({ queryKey: ['queue-statistics'] });
    },
    onError: (error) => logger.error('Falha ao enfileirar job', error),
  });

  return { addJob };
};

/**
 * Hook para retry manual de job falhado: reabre como PENDING zerando a contagem
 * de tentativas, senão `mark_job_failed` encerraria o job no primeiro erro (já no limite).
 */
export const useRetryJob = () => {
  const queryClient = useQueryClient();

  const { mutateAsync: retryJob } = useMutation({
    mutationFn: async (jobId: string): Promise<void> => {
      const { data, error } = await supabase
        .from('job_queue')
        .update({
          status: 'PENDING',
          attempts: 0,
          error_message: null,
          error_stack: null,
          started_at: null,
          completed_at: null,
          next_retry_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', jobId)
        .in('status', ['FAILED', 'CANCELLED'])
        .select('id');

      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Job não está em estado que permita retry');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-queue'] });
      queryClient.invalidateQueries({ queryKey: ['queue-statistics'] });
    },
    onError: (error) => logger.error('Falha ao reagendar job', error),
  });

  return { retryJob };
};

/**
 * Hook para cancelar um job aberto.
 * Nenhuma exclusão é feita: a fila é registro histórico (o job-worker precisa de
 * `error_stack`/`completed_at`). Cancelar é o encerramento possível pela UI.
 */
export const useDeleteJob = () => {
  const queryClient = useQueryClient();

  const deleteJob = async (jobId: string): Promise<void> => {
    const { error } = await supabase
      .from('job_queue')
      .update({ status: 'CANCELLED', completed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', jobId)
      .in('status', ['PENDING', 'PROCESSING']);

    if (error) throw error;
    logger.info(`Job ${jobId} cancelado`);
    queryClient.invalidateQueries({ queryKey: ['job-queue'] });
    queryClient.invalidateQueries({ queryKey: ['queue-statistics'] });
  };

  return { deleteJob };
};

/**
 * Hook para recarregar a fila na tela.
 * O processamento em si só roda no `job-worker` (service_role); o painel não pode
 * e não deve disparar a execução dos jobs, apenas reler o estado.
 */
export const useProcessQueue = () => {
  const queryClient = useQueryClient();

  const processQueue = async (): Promise<{ processed: number; errors: number }> => {
    await queryClient.invalidateQueries({ queryKey: ['job-queue'] });
    await queryClient.invalidateQueries({ queryKey: ['queue-statistics'] });
    return { processed: 0, errors: 0 };
  };

  return { processQueue };
};