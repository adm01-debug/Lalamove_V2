/**
 * Etapa 132: mensagem manual do operador ao motorista.
 *
 * O motor automatico (`notify-driver.ts`) decide canal por rota, respeita janela
 * de silencio e limite de frequencia, e sempre tira o texto de
 * `message_templates`. Nada disso vale aqui: o operador digitou o texto e
 * clicou em enviar. Este modulo reaproveita o que precisa ser igual (telefone,
 * opt-out, modo sombra, ledger, consumo) e deixa de fora o que e do motor.
 */

import { loadMessagingSettings, type MessagingSettings, type ReadClient } from "./registry.ts";
import { clientMessageId as buildClientMessageId, type MessageChannel } from "./router.ts";
import { smsSegments } from "../channels/sms.ts";
import { zappChannelFromEnv } from "../channels/zapp.ts";
import { smsChannelFromEnv } from "../channels/sms.ts";
import { maskPhone } from "../phone.ts";

export interface ManualMessageClient extends ReadClient {
  // deno-lint-ignore no-explicit-any
  rpc(name: string, args?: Record<string, unknown>): any;
}

export interface ManualMessageRequest {
  orderId: string;
  driverId: string;
  /** Texto livre digitado pelo operador; ja validado pelo contrato da edge. */
  text: string;
  /** Quem enviou (Z10) - vai para o ledger para a auditoria. */
  operatorId: string;
  now?: Date;
}

export interface ManualMessageSenders {
  whatsapp?: (
    phone: string,
    text: string,
    options?: { clientMessageId?: string; correlation?: string },
  ) => Promise<{
    success: boolean;
    error?: string;
    errorCode?: string;
    providerMessageId?: string | null;
  }>;
  sms?: (
    to: string,
    text: string,
    ref?: string,
  ) => Promise<{
    success: boolean;
    error?: string;
    errorCode?: string;
    providerId?: string | null;
  }>;
}

export interface ManualMessageResult {
  outcome: "sent" | "blocked" | "failed";
  /** Codigo curto para a tela traduzir; nunca texto solto do provedor. */
  reason: string | null;
  channel: MessageChannel | null;
  ledgerId: string | null;
}

function preview(text: string): string {
  return text.length > 280 ? `${text.slice(0, 277)}...` : text;
}

/**
 * Canais possiveis na ordem de preferencia. `auto` tenta WhatsApp e cai no SMS;
 * preferencia explicita do motorista manda, porque quem escolheu "so SMS" ja
 * disse que nao le WhatsApp.
 */
function canaisCandidatos(
  settings: MessagingSettings,
  preferido: string | null,
): MessageChannel[] {
  const whatsappLigado = settings.whatsappProvider !== "off";
  const smsLigado = settings.smsProvider !== "none";
  const whatsapp: MessageChannel = "whatsapp";
  const sms: MessageChannel = "sms";
  if (preferido === "sms") return smsLigado ? [sms] : [];
  if (preferido === "whatsapp") return whatsappLigado ? [whatsapp] : [];
  return [
    ...(whatsappLigado ? [whatsapp] : []),
    ...(smsLigado ? [sms] : []),
  ];
}

function remetentesDeAmbiente(settings: MessagingSettings): ManualMessageSenders {
  const senders: ManualMessageSenders = {};
  if (settings.whatsappProvider !== "off") {
    const zapp = zappChannelFromEnv();
    if (zapp) {
      senders.whatsapp = (phone, text, options) => zapp.sendText(phone, text, options);
    }
  }
  if (settings.smsProvider !== "none") {
    const sms = smsChannelFromEnv(undefined, undefined, settings.smsProvider);
    if (sms) senders.sms = (phone, text, ref) => sms.send(phone, text, ref);
  }
  return senders;
}

async function registrarBloqueio(
  supabase: ManualMessageClient,
  req: ManualMessageRequest,
  channel: MessageChannel,
  phone: string,
  reason: string,
): Promise<ManualMessageResult> {
  // Bloqueio tambem entra no ledger: o operador precisa ver na conversa que a
  // mensagem nao saiu e por que, em vez de a tela dizer "enviado" sem prova.
  const { data } = await supabase.from("notification_messages").insert({
    event: "MANUAL",
    role: "driver",
    direction: "outbound",
    channel,
    driver_id: req.driverId,
    order_id: req.orderId,
    recipient_phone: phone,
    body_preview: preview(req.text),
    status: "suppressed",
    metadata: { source: "manual", operator_id: req.operatorId, reason },
  }).select("id").maybeSingle();
  const ledgerId = data && typeof (data as { id?: unknown }).id === "string"
    ? (data as { id: string }).id
    : null;
  return { outcome: "blocked", reason, channel, ledgerId };
}

/**
 * Envia o texto do operador e registra no ledger. Nunca lanca: a tela de pedido
 * nao pode quebrar por causa de mensageiria, e o resultado sempre volta com um
 * motivo legivel por codigo.
 */
export async function sendManualDriverMessage(
  supabase: ManualMessageClient,
  req: ManualMessageRequest,
  options: { senders?: ManualMessageSenders } = {},
): Promise<ManualMessageResult> {
  const now = req.now ?? new Date();
  const texto = req.text.trim();
  try {
    if (!texto) return { outcome: "blocked", reason: "texto_vazio", channel: null, ledgerId: null };

    const { data: driverRow, error: driverError } = await supabase
      .from("drivers")
      .select("id, phone, preferred_channel")
      .eq("id", req.driverId)
      .maybeSingle();
    if (driverError) return { outcome: "failed", reason: "erro_ao_ler_motorista", channel: null, ledgerId: null };
    if (!driverRow) return { outcome: "blocked", reason: "motorista_desconhecido", channel: null, ledgerId: null };
    const row = driverRow as { phone?: unknown; preferred_channel?: unknown };
    const phone = typeof row.phone === "string" ? row.phone.trim() : "";
    if (!phone) return { outcome: "blocked", reason: "motorista_sem_telefone", channel: null, ledgerId: null };

    const [settings, optedOut] = await Promise.all([
      loadMessagingSettings(supabase),
      supabase.rpc("is_phone_opted_out", { p_phone: phone }),
    ]);
    const preferido = typeof row.preferred_channel === "string" ? row.preferred_channel : null;
    const candidatos = canaisCandidatos(settings, preferido);
    const channel = candidatos[0] ?? null;

    if (optedOut && optedOut.data === true) {
      return await registrarBloqueio(supabase, req, channel ?? "sms", phone, "opt_out");
    }
    if (settings.shadowMode) {
      return await registrarBloqueio(supabase, req, channel ?? "sms", phone, "modo_sombra");
    }
    if (!channel) {
      return await registrarBloqueio(supabase, req, "sms", phone, "sem_provedor");
    }

    const senders = options.senders ?? remetentesDeAmbiente(settings);
    const remetente: ManualMessageSenders[keyof ManualMessageSenders] | undefined =
      channel === "whatsapp" ? senders.whatsapp : senders.sms;
    if (!remetente) {
      return await registrarBloqueio(supabase, req, channel, phone, "provedor_nao_configurado");
    }

    const correlation = buildClientMessageId(
      req.orderId,
      "MANUAL",
      "driver",
      phone,
      0,
    );
    const { data: claim } = await supabase.from("notification_messages").insert({
      event: "MANUAL",
      role: "driver",
      direction: "outbound",
      channel,
      driver_id: req.driverId,
      order_id: req.orderId,
      recipient_phone: phone,
      client_message_id: correlation,
      body_preview: preview(texto),
      status: "queued",
      metadata: { source: "manual", operator_id: req.operatorId },
    }).select("id").maybeSingle();
    const ledgerId = claim && typeof (claim as { id?: unknown }).id === "string"
      ? (claim as { id: string }).id
      : null;

    const envio = channel === "whatsapp"
      ? await (remetente as NonNullable<ManualMessageSenders["whatsapp"]>)(
        phone,
        texto,
        { clientMessageId: correlation, correlation },
      )
      : await (remetente as NonNullable<ManualMessageSenders["sms"]>)(
        phone,
        texto,
        correlation,
      );
    const provider = channel === "whatsapp" ? settings.whatsappProvider : settings.smsProvider;

    if (!envio.success) {
      if (ledgerId) {
        await supabase.from("notification_messages").update({
          status: "failed",
          error_code: envio.errorCode ?? "provider_rejected",
          metadata: {
            source: "manual",
            operator_id: req.operatorId,
            error: envio.error ?? null,
          },
        }).eq("id", ledgerId);
      }
      return { outcome: "failed", reason: envio.errorCode ?? "falha_no_envio", channel, ledgerId };
    }

    if (ledgerId) {
      await supabase.from("notification_messages").update({
        status: "sent",
        sent_at: now.toISOString(),
        provider,
        provider_message_id: (envio as { providerMessageId?: string | null }).providerMessageId ?? null,
        body_preview: preview(texto),
        segments: channel === "sms" ? smsSegments(texto) : null,
      }).eq("id", ledgerId);
    }

    try {
      await supabase.rpc("record_messaging_usage", {
        p_channel: channel,
        p_provider: provider,
        p_messages: 1,
        p_segments: channel === "sms" ? smsSegments(texto) : 1,
        p_cost_cents: 0,
      });
    } catch {
      // Consumo sem tabela de preco fica em 0, igual ao motor automatico.
    }

    return { outcome: "sent", reason: null, channel, ledgerId };
  } catch (error) {
    console.error(
      `[Manual] envio manual falhou (${maskPhone(req.driverId)}):`,
      error instanceof Error ? error.message : String(error),
    );
    return { outcome: "failed", reason: "erro_inesperado", channel: null, ledgerId: null };
  }
}
