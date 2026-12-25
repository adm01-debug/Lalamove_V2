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
  deadLetteredAt?: string;
  deadLetterReason?: string;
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
 * Usa dados reais de webhook_events, driver_evaluations e job_queue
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
 * Combina dados de webhook_events, driver_evaluations e job_queue
 */
export const useJobQueue = (status?: string, limit = 50) => {
  return useQuery({
    queryKey: ['job-queue', status, limit],
    queryFn: async (): Promise<JobQueueItem[]> => {
      let query = supabase
        .from('job_queue')
        .select('attempts,completed_at,created_at,created_by,dedup_key,dead_letter_reason,dead_lettered_at,error_message,error_stack,id,max_attempts,metadata,next_retry_at,payload,priority,started_at,status,type,updated_at')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (status === 'DLQ') {
        // Esgotados: FAILED com marca de dead letter (nao e status proprio no CHECK).
        query = query.eq('status', 'FAILED').not('dead_lettered_at', 'is', null);
      } else if (status) {
        query = query.eq('status', status);
      }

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
        deadLetteredAt: job.dead_lettered_at || undefined,
        deadLetterReason: job.dead_letter_reason || undefined,
      }));
    },
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    staleTime: 2000,
  });
};

/** Tipos aceitos por `job_queue.type` — espelha o CHECK (20261221150000). */
export const JOB_TYPES = [
  'notification',
  'email',
  'whatsapp',
  'slack',
  'lalamove_sync',
  'pod_fetch',
  'evaluation',
  'webhook',
  'message_fallback',
  'geo_backfill',
  'route_plan',
  'eta_refresh',
] as const;

export type JobType = (typeof JOB_TYPES)[number];

/**
 * Hook para adicionar job à fila
 *
 * Antes fazia INSERT direto em `job_queue` — a policy de escrita é só do
 * service_role (20261122120200:162-163), então a tela falharia calada — e
 * usava tipos ('sync_bitrix24', 'cleanup') que não existem no CHECK da tabela.
 * Nunca teve consumidor. Agora chama a RPC `enfileirar_job`, que valida o tipo
 * e o papel (admin/manager) no banco.
 *
 * `runAt` (ISO 8601, opcional) agenda o job para o futuro: a RPC grava em
 * `job_queue.next_retry_at` e `get_next_jobs` so devolve o job quando a hora
 * chega (DT-11 / item 718).
 */
export const useAddJob = () => {
  const queryClient = useQueryClient();

  const addJob = async (
    type: JobType,
    payload: JobPayload,
    priority = 5,
    maxAttempts = 3,
<<<<<<< HEAD
    runAt?: string,
    webhookUrl?: string
=======
    runAt?: string
>>>>>>> origin/claude/feat-fila-agendamento-e-dlq-2212-2055
  ): Promise<string> => {
    const { data, error } = await supabase.rpc('enfileirar_job', {
      p_type: type,
      p_payload: payload as Json,
      p_priority: priority,
      p_max_attempts: maxAttempts,
      p_run_at: runAt ?? null,
<<<<<<< HEAD
      // Aviso de desfecho (DT-12, item 719): o trigger de job_queue le
      // metadata.webhook_url. Vazio = cai no n8n_webhook_url do alerta.
      p_metadata: webhookUrl?.trim()
        ? ({ webhook_url: webhookUrl.trim() } as unknown as Json)
        : ({} as Json),
=======
>>>>>>> origin/claude/feat-fila-agendamento-e-dlq-2212-2055
    });

    if (error) throw error;

    const resultado = data as { created?: boolean; id?: string; reason?: string } | null;
    if (!resultado?.created || !resultado.id) {
      throw new Error(
        MENSAGEM_ENFILEIRAR[resultado?.reason ?? ''] ?? 'Não foi possível enfileirar o job.'
      );
    }

    queryClient.invalidateQueries({ queryKey: qk.jobQueue.all() });
    queryClient.invalidateQueries({ queryKey: qk.queueStatistics.all() });

    return resultado.id;
  };

  return { addJob };
};

const MENSAGEM_ENFILEIRAR: Record<string, string> = {
  sem_permissao: 'Apenas administradores e gerentes podem enfileirar um job.',
  tipo_requer_admin:
    'Este tipo dispara envio externo ou URL escolhida: so administradores podem enfileirar.',
  tipo_invalido: 'Tipo de job não reconhecido pelo processador.',
  payload_invalido: 'O conteúdo do job precisa ser um objeto JSON.',
};

/**
 * Hook para retry manual de job falhado
 *
 * Nao faz UPDATE direto: a policy de escrita de job_queue e so do service_role,
 * entao a tela falharia calada para admin/manager. A RPC `retry_job` e a dona do
 * reenvio manual: exige admin/manager, aceita job FAILED/CANCELLED e reinicia o ciclo
 * (attempts = 0) para PENDING.
 *
 * A versao anterior chamava `mark_job_failed`, que e a RPC do job-worker: ela so
 * aceita status PROCESSING/PENDING (`WHERE status IN (...)`, devolvia false para
 * FAILED) e tem EXECUTE revogado de `authenticated`. Ou seja, o botao de Retry -
 * renderizado justamente para `status === 'FAILED'` - nunca funcionava.
 */
const MENSAGEM_RETRY: Record<string, string> = {
  sem_permissao: 'Apenas administradores e gerentes podem reenviar um job.',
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
