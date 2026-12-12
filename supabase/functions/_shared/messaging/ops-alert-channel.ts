/**
 * Entregador dos alertas operacionais de mensageria ao canal que a operacao
 * ligou em `alert_configurations`.
 *
 * `runMessagingOpsAlerts` so grava em `alerts` - e o painel. O caminho de
 * aviso do sistema e `alerts` -> job `notification` -> `job-worker` ->
 * `send-notification`, que confere `alert_configurations` antes de sair. Sem
 * o job, o alerta existe e ninguem fica sabendo (mesmo defeito que a
 * 20261203230000_alertas_seguranca_enfileiram_entrega.sql corrigiu nos
 * triggers de webhook).
 *
 * Best-effort de proposito: falha de fila nao pode derrubar a varredura.
 */

import type { OpsAlertDraft } from "./ops-alerts.ts";

/** Cliente minimo: so o RPC `add_job` da fila. */
export interface OpsAlertQueueClient {
  // deno-lint-ignore no-explicit-any
  rpc(name: string, args?: Record<string, unknown>): any;
}

/** Prioridade segue o padrao dos alertas de seguranca: CRITICAL na frente. */
export function opsAlertPriority(severity: OpsAlertDraft["severity"]): number {
  return severity === "CRITICAL" ? 9 : 7;
}

/**
 * Enfileira o job `notification` do alerta recem-criado. Ignora alerta sem id
 * (insert sem retorno) porque `send-notification` grava o desfecho em
 * `alerts.alerts_sent` pelo id.
 */
export async function dispatchAlertChannel(
  client: OpsAlertQueueClient,
  draft: OpsAlertDraft,
): Promise<void> {
  if (!draft.alertId) return;
  try {
    const { error } = await client.rpc("add_job", {
      p_type: "notification",
      p_payload: {
        alert_id: draft.alertId,
        type: draft.type,
        severity: draft.severity,
        title: draft.title,
        message: draft.message,
        metadata: { ...draft.metadata, alert_factory: "ops-alerts" },
      },
      p_priority: opsAlertPriority(draft.severity),
      p_max_attempts: 3,
      p_dedup_key: `ops-alert:${draft.type}:${draft.alertId}`,
      p_metadata: { source: "messaging_ops_alerts" },
    });
    if (error) return;
  } catch {
    // Silencio: alerta ja esta gravado, o canal tenta de novo sozinho.
  }
}