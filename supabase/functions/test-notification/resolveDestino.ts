import type { WebhookLookupClient } from "./webhook.ts";

export type Canal = "whatsapp" | "email" | "slack" | "bitrix24" | "n8n";

type ColunasAlerta = {
  whatsapp_numbers: string[] | null;
  email_addresses: string[] | null;
  slack_channels: string[] | null;
};

/**
 * O teste so pode provar o canal que ja esta configurado: o que o caller manda
 * em recipients precisa estar contido no que alert_configurations tem para esse
 * alertType. Sem isso a function virava um disparador para qualquer numero ou
 * e-mail usando as credenciais da empresa.
 */
export async function resolveDestino(
  supabase: WebhookLookupClient,
  alertType: string,
  channel: Canal,
  recipients?: string[],
): Promise<
  { ok: true; recipients: string[] | undefined } | { ok: false; message: string }
> {
  const pedidos = (recipients ?? []).map((r) => String(r).trim()).filter(Boolean);
  if (channel === "n8n" || channel === "bitrix24") {
    return { ok: true, recipients: pedidos.length ? pedidos : undefined };
  }
  if (pedidos.length === 0) return { ok: true, recipients: undefined };
  const config = await lerAlerta(supabase, alertType, channel);
  if (!config) {
    return {
      ok: false,
      message:
        "Alerta sem destinatario configurado. Use os destinatarios salvos em Configuracoes de alerta.",
    };
  }
  const salvos = config.map((v) => String(v).trim());
  const fora = pedidos.filter(
    (p) => !salvos.some((s) => s.toLowerCase() === p.toLowerCase()),
  );
  if (fora.length > 0) {
    return {
      ok: false,
      message:
        "Destinatario fora da configuracao do alerta. Use os destinatarios salvos em Configuracoes de alerta.",
    };
  }
  return { ok: true, recipients: pedidos };
}

async function lerAlerta(
  supabase: WebhookLookupClient,
  alertType: string,
  channel: Canal,
): Promise<string[] | null> {
  const coluna = channel === "whatsapp"
    ? "whatsapp_numbers"
    : channel === "email"
    ? "email_addresses"
    : channel === "slack"
    ? "slack_channels"
    : null;
  if (!coluna) return null;
  const { data, error } = await supabase
    .from("alert_configurations")
    .select(coluna)
    .eq("alert_type", alertType)
    .order("updated_at", { ascending: false })
    .limit(1);
  if (error || !data || data.length === 0) return null;
  const valor = (data[0] as unknown as Record<string, unknown>)[coluna];
  return Array.isArray(valor) ? (valor as string[]) : null;
}
