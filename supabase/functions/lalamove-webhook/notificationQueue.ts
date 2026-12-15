/**
 * AI-B19/DT-06 — o webhook respondia a Lalamove so depois de chamar
 * `send-notification` por fetch sincrono. Qualquer lentidao na edge segurava a
 * resposta, e a Lalamove trata demora como falha e desativa a URL do webhook.
 *
 * A notificacao agora entra na `job_queue` (`type='notification'`), que o cron
 * `process-job-queue` drena a cada minuto — o mesmo caminho que a avaliacao de
 * motorista ja usava.
 */
import { logger } from '../_shared/logger.ts';

export type NotificacaoParaFila = {
  alertId: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  driverId?: string | null;
  orderId?: string | null;
  recipients?: Array<{ role: string; channel: string; to: string }>;
  event?: string;
};

export type ResultadoDaFila =
  | { enfileirado: true; jobId: string | null }
  | { enfileirado: false; motivo: string };

/**
 * Enfileira um job `notification` com o payload que `processNotification`
 * (job-worker/index.ts) repassa inteiro para `send-notification`.
 *
 * `p_dedup_key` inclui o id do alerta: o mesmo alerta reenviado pela Lalamove
 * (retentativa do webhook) nao vira duas notificacoes.
 */
export async function enfileirarNotificacao(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  n: NotificacaoParaFila,
): Promise<ResultadoDaFila> {
  // Contrato v1 do send-notification (_shared/schemas.ts): snake_case;
  // metadata.recipients = destinatarios ad-hoc.
  const payload: Record<string, unknown> = {
    alert_id: n.alertId,
    type: n.type,
    severity: n.severity,
    title: n.title,
    message: n.message,
    driver_id: n.driverId ?? null,
    order_id: n.orderId ?? null,
  };
  if (n.recipients?.length) payload.metadata = { recipients: n.recipients };

  const { data, error } = await supabase.rpc('add_job', {
    p_type: 'notification',
    p_payload: payload,
    // Prioridade 5: aviso que chega ao cliente/fornecedor vem antes de geo (2)
    // e avaliacao (3). Nao havia risco de fome: a fila drena a cada minuto.
    p_priority: 5,
    p_max_attempts: 3,
    p_dedup_key: `notification:${n.alertId}`,
    p_metadata: { source: 'lalamove-webhook', event: n.event ?? null },
  });

  if (error) {
    logger.error(`[notificationQueue] alerta ${n.alertId} nao enfileirado:`, error.message ?? error);
    return { enfileirado: false, motivo: String(error.message ?? error) };
  }
  // 0 linhas = dedup: o job ja estava na fila para este alerta.
  return { enfileirado: true, jobId: typeof data === 'string' ? data : null };
}

export function descreverResultadoDaFila(r: ResultadoDaFila): string {
  return r.enfileirado ? `enfileirada (job ${r.jobId ?? 'ja existente'})` : `NAO enfileirada: ${r.motivo}`;
}