/**
 * Etapa 126 do plano de mensageria: recibo de entrega (DLR) do provedor de SMS
 * convertido para a mesma escrita de ledger que o callback do Zapp usa.
 *
 * Regras que erram caro e por isso vivem aqui, testáveis sem rede:
 *  - status desconhecido não pode virar linha: vira `ignore`, para o webhook
 *    responder 2xx e o provedor não reenviar para sempre.
 *  - DLR sem id do provedor não casa com nenhuma mensagem; gravar criaria uma
 *    linha órfã que nunca fecha, então também é `ignore`.
 *  - a data do recibo é a do webhook, não a do envio: `nextStatus` não regride
 *    e só preenche a coluna de data do status novo.
 */

import type { LedgerWrite } from "../zapp-callback/payload.ts";
import type { DeliveryStatus } from "../_shared/channels/sms.ts";

export interface SmsDeliveryReport {
  providerId?: string;
  status: DeliveryStatus;
  to?: string;
}

const STATUS_PARA_LEDGER: Record<DeliveryStatus, LedgerWrite["status"] | null> = {
  sent: "sent",
  delivered: "delivered",
  failed: "failed",
  unknown: null,
};

export function deliveryReportToWrite(
  report: SmsDeliveryReport | null,
  occurredAt: string = new Date().toISOString(),
): LedgerWrite {
  const vazio: LedgerWrite = {
    kind: "status",
    clientMessageId: null,
    providerMessageId: null,
    status: null,
    errorCode: null,
    occurredAt: null,
    sequence: null,
    bodyPreview: null,
    inbound: null,
    ignore: true,
  };

  if (!report) {
    return { ...vazio, ignoreReason: "payload_nao_reconhecido" };
  }

  const status = STATUS_PARA_LEDGER[report.status] ?? null;
  if (!status) {
    return { ...vazio, ignoreReason: "status_desconhecido" };
  }

  if (!report.providerId) {
    return { ...vazio, ignoreReason: "sem_provider_id" };
  }

  return {
    kind: "status",
    clientMessageId: null,
    providerMessageId: report.providerId,
    status,
    errorCode: report.status === "failed" ? "sms_provider_failed" : null,
    occurredAt,
    sequence: null,
    bodyPreview: null,
    inbound: null,
    ignore: false,
  };
}