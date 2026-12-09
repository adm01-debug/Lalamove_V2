/**
 * Etapa 127 do plano de mensageria: resposta do motorista por SMS entra no mesmo
 * interpretador da etapa 113 que a resposta por WhatsApp já usa.
 *
 * A conversão é mínima de propósito: `applyCallback` do `zapp-callback` já sabe
 * amarrar a resposta ao pedido (acha a última mensagem enviada para o telefone),
 * interpretar o texto com `classifyReply` e executar o efeito — opt-out, carimbo,
 * incidente. Reescrever isso aqui criaria uma segunda regra de negócio para a
 * mesma resposta, que é como dois caminhos passam a divergir.
 *
 * O que muda em relação ao WhatsApp: `channel` e `provider` vão explícitos, senão
 * a linha entra no ledger como WhatsApp/Zapp e a aba Comunicação do pedido (etapa
 * 131) mostra o canal errado.
 */

import type { LedgerWrite } from "../zapp-callback/payload.ts";
import type { SmsInbound } from "../_shared/channels/sms.ts";

export function inboundToWrite(
  inbound: SmsInbound | null,
  provider: string | null,
  occurredAt: string = new Date().toISOString(),
): LedgerWrite {
  const vazio: LedgerWrite = {
    kind: "inbound",
    clientMessageId: null,
    providerMessageId: null,
    status: null,
    errorCode: null,
    occurredAt: null,
    sequence: null,
    bodyPreview: null,
    inbound: null,
    channel: "sms",
    provider,
    ignore: true,
  };

  if (!inbound) return { ...vazio, ignoreReason: "payload_nao_reconhecido" };

  const texto = (inbound.text ?? "").trim();
  if (!texto) return { ...vazio, ignoreReason: "resposta_vazia" };
  // Sem telefone não há como saber de quem é a resposta: a linha ficaria solta e
  // o opt-out iria para o telefone errado (o `senderPhone` do ledger).
  if (!inbound.from) return { ...vazio, ignoreReason: "sem_remetente" };

  return {
    kind: "inbound",
    clientMessageId: null,
    providerMessageId: inbound.providerId ?? null,
    status: null,
    errorCode: null,
    occurredAt,
    sequence: null,
    bodyPreview: texto.slice(0, 280),
    inbound: {
      text: texto,
      choiceId: null,
      mediaUrl: null,
      location: null,
      inReplyTo: null,
      correlation: null,
    },
    channel: "sms",
    provider,
    ignore: false,
  };
}