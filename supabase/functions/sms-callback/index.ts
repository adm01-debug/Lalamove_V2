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
 * Responde 2xx em tudo que não dá para tratar (payload desconhecido, status
 * desconhecido): o provedor reenfileira em não-2xx e um payload que não sabemos
 * ler viraria retentativa infinita.
 *
 * O `serve()` roda no import, então a regra testável vive em `convert.ts`.
 */

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { corsHeaders } from "../_shared/cors.ts";
import { logger } from "../_shared/logger.ts";
import { DEFAULT_VERSION, jsonResponse } from "../_shared/contract.ts";
import { smsChannelFromEnv } from "../_shared/channels/sms.ts";
import { timingSafeEqual } from "../zapp-callback/security.ts";
import { applyCallback, type LedgerClient } from "../zapp-callback/ledger.ts";
import { deliveryReportToWrite } from "./convert.ts";

const JSON_HEADERS = { ...corsHeaders, "Content-Type": "application/json" };

function json(body: unknown, status = 200): Response {
  return jsonResponse(body, status, JSON_HEADERS, DEFAULT_VERSION);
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
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const secret = Deno.env.get("SMS_WEBHOOK_SECRET") ?? "";
  if (!secret) {
    logger.error("[sms-callback] SMS_WEBHOOK_SECRET ausente: callback recusado");
    return json({ error: "server_misconfigured" }, 503);
  }
  if (!timingSafeEqual(segredoDoHeader(req), secret)) {
    logger.error("[sms-callback] segredo de webhook invalido");
    return json({ error: "unauthorized" }, 401);
  }

  const channel = smsChannelFromEnv();
  if (!channel) {
    logger.error("[sms-callback] provedor de SMS nao configurado (SMS_PROVIDER/SMS_PROVIDER_API_KEY)");
    return json({ error: "sms_nao_configurado" }, 503);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    logger.error("[sms-callback] SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY ausentes");
    return json({ error: "server_misconfigured" }, 500);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(await req.text());
  } catch {
    return json({ error: "json_invalido" }, 400);
  }

  const report = channel.parseDeliveryReport(payload);
  const write = deliveryReportToWrite(report);
  if (write.ignore) {
    logger.log("[sms-callback] evento ignorado:", write.ignoreReason);
    return json({ ok: true, ignored: write.ignoreReason });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const ledger = supabase as unknown as LedgerClient;
  const result = await applyCallback({ client: ledger, write, senderPhone: report?.to ?? null });
  logger.log("[sms-callback]", result.outcome, result.reason ?? "");
  return json({ ok: true, outcome: result.outcome, message_id: result.messageId });
});