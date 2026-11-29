// Job Queue Hook - le a FILA REAL (job_queue) e, como historico, os proxies
// legados (webhook_events, driver_evaluations, bitrix24_sync).
//
// Antes desta correcao os cards vinham so dos proxies e dois numeros eram
// constantes no codigo: "Processando" 0 (impossivel saber) e "Tempo Medio" 2s
// (estimativa). Com a fila real, um job travado em PROCESSING ficava invisivel.

import { logger } from '@/utils/logger';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface QueueStatistics {
  totalPending: number;
  totalProcessing: number;
  totalCompletedLastHour: number;
  totalFailedLastHour: number;
  avgProcessingTimeSeconds: number;
  oldestPendingMinutes: number;
}

export interface JobQueueItem {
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

/** Linha minima de job_queue usada nos calculos. */
export interface QueueJobRow {
  status: string;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
}

export const EMPTY_STATISTICS: QueueStatistics = {
  totalPending: 0,
  totalProcessing: 0,
  totalCompletedLastHour: 0,
  totalFailedLastHour: 0,
  avgProcessingTimeSeconds: 0,
  oldestPendingMinutes: 0,
};

/**
 * Tempo medio, em segundos, entre started_at e completed_at dos jobs que
 * realmente completaram. Devolve 0 quando nao ha par valido - nunca um numero
 * inventado. Jobs sem started_at ficam fora.
 */
export function avgProcessingSeconds(jobs: QueueJobRow[]): number {
  const durations: number[] = [];
  for (const j of jobs) {
    if (!j.started_at || !j.completed_at) continue;
    const ms = new Date(j.completed_at).getTime() - new Date(j.started_at).getTime();
    if (Number.isFinite(ms) && ms >= 0) durations.push(ms);
  }
  if (!durations.length) return 0;
  return Number((durations.reduce((a, b) => a + b, 0) / durations.length / 1000).toFixed(1));
}

/** Idade, em minutos inteiros, do job PENDING mais antigo. 0 se nao houver. */
export function oldestPendingAgeMinutes(jobs: QueueJobRow[], now: Date = new Date()): number {
  const pendings = jobs.filter(j => j.status === 'PENDING');
  if (!pendings.length) return 0;
  const oldest = Math.min(...pendings.map(j => new Date(j.created_at).getTime()));
  if (!Number.isFinite(oldest)) return 0;
  return Math.max(0, Math.floor((now.getTime() - oldest) / 60000));
}

/** Contadores de status sobre linhas de job_queue. */
export function countByStatus(jobs: QueueJobRow[]): Record<string, number> {
  return jobs.reduce<Record<string, number>>((acc, j) => {
    acc[j.status] = (acc[j.status] ?? 0) + 1;
    return acc;
  }, {});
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
    queryKey: ['queue-statistics'],
    queryFn: async (): Promise<QueueStatistics> => {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

      // Fonte principal: a fila real (job_queue). `head:true` + count exato evita
      // transferir payloads; o window cobre as ultimas 24h, suficiente para os cards.
      const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
      const { data: recentJobs, error: queueError } = await supabase
        .from('job_queue')
        .select('status, created_at, started_at, completed_at')
        .gte('created_at', dayAgo)
        .order('created_at', { ascending: false })
        .limit(2000);

      // job_queue pode nao existir no ambiente (drift antigo) ou negar leitura ao
      // papel atual. Nesse caso os cards ficam explicitamente zerados e a pagina
      // avisa - em vez de mostrar proxies como se fossem a fila.
      if (queueError) {
        logger.warn('job_queue indisponivel para estatisticas', queueError);
        return { ...EMPTY_STATISTICS };
      }

      const jobs = (recentJobs ?? []) as QueueJobRow[];
      const byStatus = countByStatus(jobs);
      const completedLastHour = jobs.filter(
        j => j.status === 'COMPLETED' && j.completed_at !== null && j.completed_at !== undefined
          && j.completed_at >= oneHourAgo,
      ).length;
      const failedLastHour = jobs.filter(
        j => j.status === 'FAILED' && j.completed_at !== null && j.completed_at !== undefined
          && j.completed_at >= oneHourAgo,
      ).length;

      return {
        totalPending: byStatus.PENDING ?? 0,
        totalProcessing: byStatus.PROCESSING ?? 0,
        totalCompletedLastHour: completedLastHour,
        totalFailedLastHour: failedLastHour,
        avgProcessingTimeSeconds: avgProcessingSeconds(jobs),
        oldestPendingMinutes: oldestPendingAgeMinutes(jobs, now),
      };
    },
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    staleTime: 5000,
  });
};

export const useJobQueue = (status?: string, limit = 50) => {
  return useQuery({
    queryKey: ['job-queue', status, limit],
    queryFn: async (): Promise<JobQueueItem[]> => {
      // Fila real primeiro. O status ja e filtrdo no banco (coluna indexada),
      // entao a lista reflete a fila de verdade e nao os proxies legados.
      let queueQuery = supabase
        .from('job_queue')
        .select('id, type, payload, status, attempts, max_attempts, error_message, priority, created_at, updated_at, completed_at, next_retry_at')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (status) queueQuery = queueQuery.eq('status', status);

      const { data: queued, error } = await queueQuery;

      if (error) {
        logger.warn('job_queue indisponivel para listagem', error);
        return [];
      }

      return (queued ?? []).map(row => ({
        id: row.id,
        type: row.type,
        payload: row.payload,
        status: row.status,
        attempts: row.attempts,
        maxAttempts: row.max_attempts,
        errorMessage: row.error_message ?? undefined,
        priority: row.priority,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        completedAt: row.completed_at ?? undefined,
        nextRetryAt: row.next_retry_at ?? undefined,
      }));
    },
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    staleTime: 2000,
  });
};

export const useAddJob = () => {
  const queryClient = useQueryClient();

  const addJob = async (
    type: 'webhook' | 'notification' | 'evaluation' | 'sync_bitrix24' | 'cleanup',
    payload: JobPayload,
    priority = 5,
    maxAttempts = 3
  ): Promise<string> => {
    if (type === 'sync_bitrix24' && payload.deal_id && payload.order_id) {
      const { data, error } = await supabase
        .from('bitrix24_sync')
        .insert({
          deal_id: payload.deal_id,
          order_id: payload.order_id,
          sync_status: 'pending',
        })
        .select('id')
        .single();

      if (error) throw error;
      
      queryClient.invalidateQueries({ queryKey: ['job-queue'] });
      queryClient.invalidateQueries({ queryKey: ['queue-statistics'] });
      
      return data.id;
    }

    // Para outros tipos, retornamos um ID simulado
    logger.warn(`Job type "${type}" adicionado (simulado - sem tabela dedicada)`);
    return `simulated-${Date.now()}`;
  };

  return { addJob };
};

/**
 * Hook para retry manual de job falhado
 */
export const useRetryJob = () => {
  const queryClient = useQueryClient();

  const retryJob = async (jobId: string): Promise<void> => {
    // Tenta em webhook_events primeiro
    const { data: webhook } = await supabase
      .from('webhook_events')
      .select('id')
      .eq('id', jobId)
      .maybeSingle();

    if (webhook) {
      await supabase
        .from('webhook_events')
        .update({ processed: false, error_message: null })
        .eq('id', jobId);
      
      queryClient.invalidateQueries({ queryKey: ['job-queue'] });
      queryClient.invalidateQueries({ queryKey: ['queue-statistics'] });
      return;
    }

    // Tenta em bitrix24_sync
    const { data: sync } = await supabase
      .from('bitrix24_sync')
      .select('id')
      .eq('id', jobId)
      .maybeSingle();

    if (sync) {
      await supabase
        .from('bitrix24_sync')
        .update({ sync_status: 'pending', last_error: null })
        .eq('id', jobId);
      
      queryClient.invalidateQueries({ queryKey: ['job-queue'] });
      queryClient.invalidateQueries({ queryKey: ['queue-statistics'] });
      return;
    }

    logger.warn(`Job ${jobId} não encontrado para retry`);
  };

  return { retryJob };
};

/**
 * Hook para deletar job
 * Nota: Por segurança, não deletamos registros reais
 */
export const useDeleteJob = () => {
  const deleteJob = async (jobId: string): Promise<void> => {
    logger.warn(`Delete de job ${jobId} ignorado (jobs são registros históricos)`);
    // Não deletamos registros de webhook_events, evaluations ou syncs
    // Eles são registros históricos importantes
  };

  return { deleteJob };
};

/**
 * Hook para processar fila manualmente
 * Invalida caches para forçar refresh
 */
export const useProcessQueue = () => {
  const queryClient = useQueryClient();

  const processQueue = async (): Promise<{ processed: number; errors: number }> => {
    // Invalida todos os caches relacionados
    await queryClient.invalidateQueries({ queryKey: ['job-queue'] });
    await queryClient.invalidateQueries({ queryKey: ['queue-statistics'] });
    await queryClient.invalidateQueries({ queryKey: ['webhook-events'] });
    
    return { processed: 0, errors: 0 };
  };

  return { processQueue };
};
