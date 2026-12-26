/**
 * Etapa 90 do plano de mensageria: execucao do fallback temporizado.
 *
 * O `notify-driver` agenda um job `message_fallback` quando o WhatsApp saiu e o
 * SMS esta configurado. Este processador roda no `job-worker` (cron de 1 min):
 * confere se o WhatsApp realmente nao foi entregue, se ja nao houve fallback e
 * so entao gasta o SMS.
 *
 * Nada aqui pode rodar em modo sombra: sombra e decisao de *enviar*, e um job so
 * nasce depois de um envio real.
 */

import {
  loadMessagingSettings,
  type ReadClient,
} from "../_shared/messaging/registry.ts";
import { shouldFallback } from "../_shared/messaging/router.ts";
import { smsFallbackText } from "../_shared/messaging/fallback.ts";
import { smsChannelFromEnv, smsSegments } from "../_shared/channels/sms.ts";
import { logger } from "../_shared/logger.ts";

export interface FallbackClient extends ReadClient {
  // deno-lint-ignore no-explicit-any
  rpc(name: string, args?: Record<string, unknown>): any;
}

export interface FallbackPayload {
  message_id: string;
  client_message_id?: string | null;
  order_id?: string | null;
  driver_id?: string | null;
  event?: string | null;
  role?: string | null;
  text?: string | null;
}

export interface SmsTransport {
  send(
    phone: string,
    text: string,
    ref?: string,
  ): Promise<{ success: boolean; error?: string; providerId?: string | null }>;
}

export interface FallbackOptions {
  now?: Date;
  /** Injetado nos testes; em producao resolve o canal do ambiente. */
  sms?: SmsTransport | null;
}

export type FallbackOutcome =
  | {
    status: "sent";
    fallback_id: string | null;
    provider_message_id: string | null;
    segments: number;
  }
  | { status: "skipped"; reason: string; fallback_id?: string | null };

interface ParentMessage {
  id: string;
  event: string;
  role: string;
  channel: string;
  status: string;
  recipient_phone: string | null;
  driver_id: string | null;
  order_id: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
}

function preview(text: string): string {
  return text.length > 280 ? `${text.slice(0, 277)}...` : text;
}

const DELIVERED_STATUSES = new Set(["delivered", "read"]);

/**
 * O fallback nao pode duplicar: se a linha filha ja existe (retry do job depois
 * de um envio cujo update falhou), nao gasta outro SMS.
 */
export async function processMessageFallback(
  supabase: FallbackClient,
  payload: FallbackPayload | Record<string, unknown>,
  options: FallbackOptions = {},
): Promise<FallbackOutcome> {
  const now = options.now ?? new Date();
  const messageId = (payload as FallbackPayload)?.message_id;
  if (!messageId) throw new Error("message_fallback: payload sem message_id");

  const { data: parentRaw, error: parentError } = await supabase
    .from("notification_messages")
    .select(
      "id, event, role, channel, status, recipient_phone, driver_id, order_id, sent_at, delivered_at, read_at",
    )
    .eq("id", messageId)
    .maybeSingle();
  if (parentError) throw parentError;
  if (!parentRaw) return { status: "skipped", reason: "mensagem_desconhecida" };
  const parent = parentRaw as ParentMessage;

  if (
    DELIVERED_STATUSES.has(parent.status) ||
    parent.delivered_at !== null ||
    parent.read_at !== null
  ) {
    return { status: "skipped", reason: "ja_entregue" };
  }
  if (parent.status === "failed" || parent.status === "expired") {
    // Quem falhou nao "espera entrega": o fallback imediato da etapa 91 cobre
    // esse caso dentro do proprio despacho.
    return { status: "skipped", reason: `mensagem_${parent.status}` };
  }

  const { data: childRaw, error: childError } = await supabase
    .from("notification_messages")
    .select("id, status")
    .eq("fallback_of", messageId)
    .maybeSingle();
  if (childError) throw childError;
  if (childRaw) {
    return {
      status: "skipped",
      reason: "fallback_ja_enviado",
      fallback_id: String((childRaw as { id: string }).id),
    };
  }

  const settings = await loadMessagingSettings(supabase);
  if (settings.smsProvider === "none") {
    return { status: "skipped", reason: "sms_desligado" };
  }

  const sentAt = parent.sent_at ? new Date(parent.sent_at) : null;
  if (!shouldFallback(sentAt, now, settings.smsFallbackAfterMin)) {
    return { status: "skipped", reason: "cedo_demais" };
  }

  const phone = parent.recipient_phone?.trim();
  if (!phone) return { status: "skipped", reason: "sem_telefone" };

  const rawText = (payload as FallbackPayload).text ?? null;
  if (!rawText || rawText.trim().length === 0) {
    return { status: "skipped", reason: "sem_texto" };
  }
  const text = smsFallbackText(rawText);

  const sms = options.sms === undefined
    ? smsChannelFromEnv(undefined, undefined, settings.smsProvider)
    : options.sms;
  if (!sms) return { status: "skipped", reason: "sms_desligado" };

  const ref = (payload as FallbackPayload).client_message_id
    ? `${payload.client_message_id}:fallback`
    : undefined;
  const result = await sms.send(phone, text, ref);
  if (!result.success) {
    // Lancar deixa o job_queue tentar de novo (3x). Gravar a linha filha aqui
    // travaria o retry pelo guard de "fallback_ja_enviado".
    throw new Error(`message_fallback: envio de SMS falhou (${result.error ?? "sem motivo"})`);
  }

  const segments = smsSegments(text);
  const { data: inserted, error: insertError } = await supabase
    .from("notification_messages")
    .insert({
      event: parent.event,
      role: parent.role,
      direction: "outbound",
      channel: "sms",
      driver_id: parent.driver_id,
      order_id: parent.order_id,
      recipient_phone: phone,
      client_message_id: null,
      fallback_of: parent.id,
      status: "sent",
      provider: settings.smsProvider,
      provider_message_id: result.providerId ?? null,
      body_preview: preview(text),
      segments,
      sent_at: now.toISOString(),
      metadata: {
        source: "job-worker:message_fallback",
        after_min: settings.smsFallbackAfterMin,
        parent_channel: parent.channel,
      },
    })
    .select("id")
    .maybeSingle();
  // 23505 = mesmo provider_message_id gravado por outra tentativa: o SMS saiu
  // uma vez so, entao nao e erro.
  if (insertError && insertError.code !== "23505") throw insertError;

  // So registra: o SMS ja saiu, falhar o job o mandaria de novo.
  // Custo sem tabela de preco por segmento (etapa 129): registrar 0 e o
  // mesmo comportamento do despacho normal.
  const { error: usageError } = await supabase.rpc("record_messaging_usage", {
    p_channel: "sms",
    p_provider: settings.smsProvider,
    p_messages: 1,
    p_segments: segments,
    p_cost_cents: 0,
  });
  if (usageError) logger.error("[message_fallback] uso de SMS nao registrado:", usageError.message);

  return {
    status: "sent",
    fallback_id: inserted?.id ? String(inserted.id) : null,
    provider_message_id: result.providerId ?? null,
    segments,
  };
}