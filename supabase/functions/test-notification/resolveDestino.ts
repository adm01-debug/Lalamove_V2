import type { WebhookLookupClient } from "./webhook.ts";

<<<<<<< HEAD
export type Canal = "whatsapp" | "email" | "slack" | "bitrix24" | "zapp_grupo" | "n8n";
=======
export type Canal = "whatsapp" | "email" | "slack" | "n8n";
>>>>>>> origin/main

type ColunasAlerta = {
  whatsapp_numbers: string[] | null;
  email_addresses: string[] | null;
  slack_channels: string[] | null;
  zapp_group_jids: string[] | null;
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
  if (channel === "n8n") {
    return { ok: true, recipients: pedidos.length ? pedidos : undefined };
  }
  if (pedidos.length === 0) return { ok: true, recipients: undefined };
  const linhas = await lerAlerta(supabase, alertType, channel);
  const salvos = unicos(linhas.flatMap((l) => (Array.isArray(l) ? l : [])).map(String).map((v) => v.trim()).filter(Boolean));
  if (salvos.length === 0) {
    return {
      ok: false,
      message:
        "Alerta sem destinatario configurado. Use os destinatarios salvos em Configuracoes de alerta.",
    };
  }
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
): Promise<string[][]> {
  const coluna = channel === "whatsapp"
    ? "whatsapp_numbers"
    : channel === "email"
    ? "email_addresses"
    : channel === "slack"
    ? "slack_channels"
    : channel === "zapp_grupo"
    ? "zapp_group_jids"
    : null;
  if (!coluna) return [];
  const { data, error } = await supabase
    .from("alert_configurations")
    .select(coluna)
    .eq("alert_type", alertType)
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error || !data) return [];
  const saida: string[][] = [];
  for (const linha of data) {
    const valor = linha[coluna];
    saida.push(Array.isArray(valor) ? (valor as string[]) : []);
  }
  return saida;
}

function unicos(valores: string[]): string[] {
  const vistos = new Set<string>();
  const saida: string[] = [];
  for (const v of valores) {
    const chave = v.toLowerCase();
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    saida.push(v);
  }
  return saida;
}
