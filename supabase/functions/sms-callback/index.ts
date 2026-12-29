/**
 * Etapa 126 do plano de mensageria: edge `sms-callback`.
 *
 * Recebe o recibo de entrega (DLR) do provedor de SMS e grava no ledger
 * `notification_messages`, usando a MESMA regra do `zapp-callback`
 * (`applyCallback`): status nunca regride, só preenche a data do status novo.
 *
 * Fail-closed na autenticação: sem `SMS_WEBHOOK_SECRET` a edge recusa tudo.
 * Diferente do Zapp, Comtele e Zenvia não assinam o corpo com HMAC — o que dá
 * para exigir é um segredo combinado no header (`x-webhook-secret` ou
 * `Authorization: Bearer ...`), comparado sem vazar tempo. Aceitar callback sem
 * segredo escreve no ledger de mensagens, então ficar fora do ar é melhor.
 *
 * Etapa 127: o mesmo endpoint recebe a resposta do motorista. Um payload de
 * recibo e um de resposta são distinguíveis pelo formato (`parseDeliveryReport`
 * devolve null para o de resposta, `parseInbound` devolve null para o de
 * recibo), então a resposta cai no `applyCallback` com `kind: "inbound"` — a
 * interpretação (opção numerada, palavra-chave, opt-out) continua sendo a da
 * etapa 113, não uma segunda cópia para SMS.
 *
 * Responde 2xx em tudo que não dá para tratar (payload desconhecido, status
 * desconhecido): o provedor reenfileira em não-2xx e um payload que não sabemos
 * ler viraria retentativa infinita.
 *
 * O `serve()` roda no import, então a regra testável vive em `convert.ts`.
 */

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import type { ContractVersion } from "../_shared/contract.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { corsHeaders } from "../_shared/cors.ts";
import { logger } from "../_shared/logger.ts";
import {
  buildErrorBody,
  errorCodeForStatus,
  errorResponse,
  jsonResponse,
  parseJsonText,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { smsChannelFromEnv } from "../_shared/channels/sms.ts";
import {
  loadMessagingSettings,
  type ReadClient,
} from "../_shared/messaging/registry.ts";
import { timingSafeEqual } from "../zapp-callback/security.ts";
import { applyCallback, type LedgerClient } from "../zapp-callback/ledger.ts";
import { deliveryReportToWrite } from "./convert.ts";
import { inboundToWrite } from "./inbound.ts";

const JSON_HEADERS = { ...corsHeaders, "Content-Type": "application/json" };

function json(body: unknown, status: number, version: ContractVersion): Response {
  return jsonResponse(body, status, JSON_HEADERS, version);
}

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao: antes cada status daqui saia como `{ error: "texto" }`.
 */
function erro(message: string, status: number, version: ContractVersion): Response {
  return json(buildErrorBody(errorCodeForStatus(status), message, [], version), status, version);
}

/** Header compartilhado aceito em dois formatos dos provedores brasileiros. */
function segredoDoHeader(req: Request): string {
  const direto = req.headers.get("x-webhook-secret") ?? "";
  if (direto) return direto;
  const auth = req.headers.get("authorization") ?? "";
  return auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const version = resolveContractVersion(req);
  if (req.method !== "POST") {
    return erro("method_not_allowed", 405, version);
  }

  const secret = Deno.env.get("SMS_WEBHOOK_SECRET") ?? "";
  if (!secret) {
    logger.error("[sms-callback] SMS_WEBHOOK_SECRET ausente: callback recusado");
    return erro("server_misconfigured", 503, version);
  }
  if (!timingSafeEqual(segredoDoHeader(req), secret)) {
    logger.error("[sms-callback] segredo de webhook invalido");
    return erro("unauthorized", 401, version);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    logger.error("[sms-callback] SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY ausentes");
    return erro("server_misconfigured", 500, version);
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  // Etapa 121: o recibo tem o formato do provedor escolhido pelo admin em
  // `messaging_settings`; ler com o provedor do ambiente quebraria o parse
  // quando a tela troca o seletor.
  const settings = await loadMessagingSettings(
    supabase as unknown as ReadClient,
  );
  const channel = smsChannelFromEnv(undefined, undefined, settings.smsProvider);
  if (!channel) {
    logger.error("[sms-callback] provedor de SMS nao configurado (SMS_PROVIDER/SMS_PROVIDER_API_KEY)");
    return erro("sms_nao_configurado", 503, version);
  }

  // O contrato `sms-callback` existia no CONTRACT_REGISTRY e nunca era aplicado:
  // o corpo entrava por `JSON.parse` cru e o JSON malformado saia como 400
  // `{error:"json_invalido"}`, enquanto a OpenAPI publicada promete 422 no
  // formato unico. O schema e de corpo opcional (OPTIONAL_BODY_CONTRACTS) porque
  // o payload e do provedor de SMS, entao o que ele recusa e corpo que nao seja
  // objeto; o reconhecimento do evento segue com `parseDeliveryReport`/`parseInbound`.
  const parsed = parseJsonText(await req.text(), version);
  if (!parsed.ok) return errorResponse(parsed, JSON_HEADERS);
  const contrato = validateContract(
    getSchema("sms-callback", version),
    parsed.value,
    version,
  );
  if (!contrato.ok) return errorResponse(contrato, JSON_HEADERS);
  const payload: unknown = contrato.data;

  const report = channel.parseDeliveryReport(payload);
  const inbound = report ? null : channel.parseInbound(payload);
  const write = report ? deliveryReportToWrite(report) : inboundToWrite(inbound, channel.name);
  if (write.ignore) {
    logger.log("[sms-callback] evento ignorado:", write.ignoreReason);
    return json({ ok: true, ignored: write.ignoreReason }, 200, version);
  }

  const ledger = supabase as unknown as LedgerClient;
  const senderPhone = report?.to ?? inbound?.from ?? null;
  const result = await applyCallback({ client: ledger, write, senderPhone });
  logger.log("[sms-callback]", write.kind, result.outcome, result.reason ?? "",
    (result.effects ?? []).join(" "));
  return json({
    ok: true,
    kind: write.kind,
    outcome: result.outcome,
    message_id: result.messageId,
    effects: result.effects ?? [],
  }, 200, version);
});