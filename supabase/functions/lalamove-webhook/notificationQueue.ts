/**
 * AI-B19/DT-06 — o webhook respondia a Lalamove so depois de chamar
 * `send-notification` por fetch sincrono. Qualquer lentidao na edge segurava a
 * resposta, e a Lalamove trata demora como falha e desativa a URL do webhook.
 *
 * A notificacao agora entra na `job_queue` (`type='notification'`), que o cron
 * `process-job-queue` drena a cada minuto — o mesmo caminho que a avaliacao de
 * motorista ja usava — e o `processNotification` do job-worker repassa o
 * payload inteiro para `send-notification`.
 */
import { logger, requestIdAtual } from '../_shared/logger.ts';
import { acceptRequestId } from '../_shared/request-id.ts';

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
  /** AT-14: request-id do clique/webhook que originou o aviso. */
  requestId?: string | null;
};

export type ResultadoDaFila =
  | { enfileirado: true; jobId: string | null }
  | { enfileirado: false; motivo: string };

/**
 * Payload do job: o contrato v1 do `send-notification` (`_shared/schemas.ts`)
 * em snake_case, com os destinatarios ad-hoc em `metadata.recipients`.
 */
export function payloadDoJob(n: NotificacaoParaFila): Record<string, unknown> {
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
  return payload;
}

/**
 * Enfileira o aviso. `p_dedup_key` inclui o id do alerta: a mesma notificacao
 * reenviada pela Lalamove (retentativa do webhook) nao vira duas.
 */
export async function enfileirarNotificacao(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  n: NotificacaoParaFila,
): Promise<ResultadoDaFila> {
  // AT-14: o request-id do clique/webhook viaja no metadata do job; o
  // job-worker o devolve ao send-notification, que o escreve nos logs.
  const requestId = acceptRequestId(n.requestId) ?? acceptRequestId(requestIdAtual());
  const { data, error } = await supabase.rpc('add_job', {
    p_type: 'notification',
    p_payload: payloadDoJob(n),
    // Prioridade 5: aviso que chega ao cliente/fornecedor vem antes de geo (2)
    // e avaliacao (3). A fila drena a cada minuto, entao ninguem passa fome.
    p_priority: 5,
    p_max_attempts: 3,
    p_dedup_key: `notification:${n.alertId}`,
    p_metadata: {
      source: 'lalamove-webhook',
      event: n.event ?? null,
      ...(requestId ? { request_id: requestId } : {}),
    },
  });

  if (error) {
    logger.error(`[notificationQueue] alerta ${n.alertId} nao enfileirado: ${String(error.message ?? error)}`);
    return { enfileirado: false, motivo: String(error.message ?? error) };
  }
  return { enfileirado: true, jobId: typeof data === 'string' ? data : null };
}

export function descreverResultadoDaFila(r: ResultadoDaFila): string {
  return r.enfileirado ? `enfileirada (job ${r.jobId ?? 'ja existente'})` : `NAO enfileirada: ${r.motivo}`;
}