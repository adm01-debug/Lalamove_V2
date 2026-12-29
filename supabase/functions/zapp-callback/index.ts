/**
 * Etapa 96 do plano de mensageria: edge `zapp-callback`.
 *
 * Recebe os tres eventos do Zapp (etapas 15, 16 e 68), verifica a assinatura
 * HMAC com janela anti-replay e grava no ledger `notification_messages`.
 * Responde 2xx rapido: o Zapp reenfileira em qualquer nao-2xx, e um erro nosso
 * de banco nao pode virar uma fila de retentativas identicas.
 *
 * Tambem expoe a rota de leitura do cartao do pedido (etapa 67), autenticada
 * pela mesma chave: `GET .../zapp-callback?order_id=<uuid>`.
 *
 * O `serve()` roda no import, entao toda a logica testavel vive em
 * `security.ts`, `payload.ts` e `ledger.ts`; aqui fica so o cabeamento HTTP.
 */

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { corsHeaders } from "../_shared/cors.ts";
import { logger } from "../_shared/logger.ts";
import {
  buildErrorBody,
  DEFAULT_VERSION,
  errorCodeForStatus,
  jsonResponse,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { matchesAnySecret, readSecrets, verifyCallbackSignature } from "./security.ts";
import { parseCallback } from "./payload.ts";
import { applyCallback, type LedgerClient } from "./ledger.ts";

const JSON_HEADERS = { ...corsHeaders, "Content-Type": "application/json" };

/**
 * Etapa 18: versão do contrato do callback no header `X-Api-Version`.
 * Callback de terceiro pode omitir o header — ausente equivale a esta versão,
 * que é a mesma declarada em `info.version` de `docs/integracoes/zapp-messaging-api.yaml`.
 */
export const API_VERSION = 1;

function json(body: unknown, status = 200): Response {
  // Etapa 35: o 200 também leva `x-contract-version`. Callback de terceiro não
  // manda header de versão, então sai a default (v1).
  const response = jsonResponse(body, status, JSON_HEADERS, DEFAULT_VERSION);
  response.headers.set("X-Api-Version", String(API_VERSION));
  return response;
}

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao: antes cada status daqui saia como `{ error: "texto" }`.
 * O Zapp so olha o status (reenfileira em nao-2xx), entao o corpo novo muda o
 * que aparece no log dele, nao o comportamento da fila.
 */
function erro(message: string, status: number): Response {
  return json(buildErrorBody(errorCodeForStatus(status), message, [], DEFAULT_VERSION), status);
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const secret = Deno.env.get("ZAPP_CALLBACK_SECRET") ?? "";
  // Etapa 400: durante a rotação o Zapp ainda assina com o segredo antigo.
  // Enquanto ZAPP_CALLBACK_SECRET_PREVIOUS existir, os dois valem.
  const previousSecret = (Deno.env.get("ZAPP_CALLBACK_SECRET_PREVIOUS") ?? "").trim();
  const readSecretList = readSecrets((key) => Deno.env.get(key));
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    logger.error("[zapp-callback] SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY ausentes");
    return erro("server_misconfigured", 500);
  }
  const supabase = createClient(supabaseUrl, serviceKey);
  const ledger = supabase as unknown as LedgerClient;

  // ── Etapa 67: leitura do cartao do pedido ────────────────────────────────
  if (req.method === "GET") {
    const auth = req.headers.get("authorization") ?? "";
    const apiKey = req.headers.get("x-zapp-key") ?? "";
    const bearer = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length) : "";
    const presented = apiKey || bearer;
    if (!matchesAnySecret(presented, readSecretList)) {
      return erro("unauthorized", 401);
    }
    const orderId = new URL(req.url).searchParams.get("order_id");
    if (!orderId) return erro("order_id_obrigatorio", 400);
    const { data, error } = await supabase
      .from("notification_messages")
      .select("id,event,role,direction,channel,status,body_preview,created_at,metadata")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      logger.error("[zapp-callback] falha ao ler ledger:", error.message);
      return erro("query_falhou", 500);
    }
    return json({ messages: data ?? [] });
  }

  if (req.method !== "POST") return erro("method_not_allowed", 405);

  // A assinatura cobre o corpo cru - ler o texto ANTES de qualquer parse.
  const rawBody = await req.text();

  const verified = await verifyCallbackSignature({
    secret,
    previousSecret,
    rawBody,
    header: req.headers.get("x-zapp-signature"),
  });
  if (!verified.valid) {
    // 401 sem detalhe do motivo no corpo: o motivo vai para o log, nao para o
    // chamador (quem forjou a assinatura nao precisa de dica).
    logger.error("[zapp-callback] assinatura rejeitada:", verified.reason);
    return erro("unauthorized", 401);
  }
  if (verified.keyId === "previous") {
    // Etapa 400: aviso para fechar a rotacao - trocar o segredo no Zapp e
    // remover ZAPP_CALLBACK_SECRET_PREVIOUS.
    logger.warn("[zapp-callback] callback assinado com o segredo anterior; rotacao pendente");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return erro("json_invalido", 400);
  }

  // O contrato `zapp-callback` passa a ser APLICADO: antes a edge lia o corpo e
  // gravava no ledger sem schema nenhum, apoiada so na dispensa do guard
  // (check-edge-contracts.mjs), que a classificava como "corpo opaco".
  //
  // A reprovacao NAO vira 422 de proposito. Este endpoint responde 2xx em tudo
  // que nao sabe tratar (ver o cabecalho deste arquivo): o provedor reenfileira
  // em nao-2xx, entao um corpo que nunca vai mudar viraria retentativa infinita.
  // O payload fora do contrato segue o mesmo caminho do `payload_invalido` do
  // parser — registrado no log, 200 com o motivo. Quem chega aqui ja passou pelo
  // HMAC sobre os bytes crus, entao nao e caminho de chamador anonimo.
  const contrato = validateContract(
    getSchema("zapp-callback", DEFAULT_VERSION),
    payload,
    DEFAULT_VERSION,
  );
  if (!contrato.ok) {
    logger.warn(
      "[zapp-callback] corpo fora do contrato:",
      contrato.body.error.fields.map((f) => f.field).join(",") || "(root)",
    );
    return json({ ok: true, ignored: "fora_do_contrato" });
  }

  const write = parseCallback(contrato.data);
  if (write.ignore) {
    // 200 de proposito: evento que nao sabemos tratar nao pode ser reenviado
    // eternamente. Fica registrado no log para diagnostico.
    logger.log("[zapp-callback] evento ignorado:", write.ignoreReason);
    return json({ ok: true, ignored: write.ignoreReason });
  }

  // Etapa 59: aviso de instancia nao e mensagem — entra no ledger como evento
  // sem destinatario, so para o painel de saude e o alerta saberem que o
  // WhatsApp da logistica caiu. `status: queued` de proposito: nao casa com
  // nenhum filtro de entrega, falha ou mensagem presa.
  if (write.kind === "channel_status") {
    const { error } = await supabase.from("notification_messages").insert({
      event: "channel.status",
      role: "internal",
      direction: "inbound",
      channel: "whatsapp",
      provider: "zapp",
      status: "queued",
      error_code: write.errorCode,
      occurred_at: write.occurredAt ?? new Date().toISOString(),
      metadata: {
        kind: "channel_status",
        state: write.channelState,
        instance: write.channelInstance,
        sequence: write.sequence,
      },
    });
    if (error) {
      logger.error("[zapp-callback] falha ao gravar canal:", error.message);
      return json({ ok: true, outcome: "channel_status_nao_gravado" });
    }
    logger.log("[zapp-callback] channel.status:", write.channelState, write.channelInstance ?? "");
    return json({ ok: true, outcome: "channel_status", state: write.channelState });
  }

  // ── Item 396: descadastro vindo do proprio Zapp ──────────────────────────
  // O contact.optout diz que o contato pediu para sair pelo lado do Zapp. Grava
  // no mesmo livro que a resposta "SAIR" usa, para `is_phone_opted_out()` ver
  // os dois do mesmo jeito.
  if (write.kind === "contact_optout") {
    const phone = write.optoutPhone ?? "";
    const reason = "opt-out no Zapp" + (write.bodyPreview ? ": " + write.bodyPreview : "");
    const { error } = await supabase
      .from("notification_optouts")
      .insert({ phone, reason });
    // Telefone ja descadastrado e sucesso: o estado desejado vale.
    const already = error && /duplicate key|unique/i.test(error.message);
    if (error && !already) {
      logger.error("[zapp-callback] falha ao gravar opt-out:", error.message);
      return erro("optout_falhou", 500);
    }
    logger.warn("[zapp-callback] opt-out do Zapp registrado:", phone, already ? "(ja estava)" : "");
    return json({ ok: true, outcome: already ? "optout_ja_estava" : "optout" });
  }

  const senderPhone = typeof (payload as Record<string, unknown>)?.from === "string"
    ? String((payload as Record<string, unknown>).from)
    : null;

  const result = await applyCallback({ client: ledger, write, senderPhone });
  logger.log("[zapp-callback]", result.outcome, result.reason ?? "");
  // Etapa 114: o efeito da resposta fica no log mesmo quando nao ha tabela para
  // gravar (o motivo importa para nao parecer que a resposta sumiu).
  if (result.effects?.length) logger.log("[zapp-callback] efeitos:", result.effects.join(","));
  for (const skip of result.skipped ?? []) {
    logger.log("[zapp-callback] efeito ignorado:", skip.effect, skip.reason);
  }
  for (const fail of result.failed ?? []) {
    logger.error("[zapp-callback] efeito falhou:", fail.effect, fail.reason);
  }
  return json({ ok: true, outcome: result.outcome, message_id: result.messageId });
});