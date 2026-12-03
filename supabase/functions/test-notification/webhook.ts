export interface WebhookLookupClient {
  from(table: string): {
    select(cols: string): {
      eq(col: string, value: string): WebhookQuery;
      not(col: string, op: string, value: unknown): WebhookQuery;
    };
  };
}

/** Cadeia minima do PostgREST usada pelas consultas deste modulo. */
type WebhookQuery = {
  not(col: string, op: string, value: unknown): WebhookQuery;
  order(col: string, opts: { ascending: boolean }): WebhookQuery;
  limit(n: number): PromiseLike<{
    data: Array<Record<string, unknown>> | null;
    error: unknown;
  }>;
};

/**
 * O corpo nao escolhe o destino do webhook: a URL sai de
 * `alert_configurations.n8n_webhook_url` (a mesma que o motor de alertas usa em
 * send-notification/index.ts:943). Assim ninguem usa esta function para fazer o
 * servidor chamar uma URL qualquer, e o teste continua provando o canal real.
 */
export async function resolveN8nWebhook(
  supabase: WebhookLookupClient,
  alertType: string,
): Promise<{ url: string | null; error: boolean }> {
  const { data, error } = await supabase
    .from("alert_configurations")
    .select("n8n_webhook_url")
    .eq("alert_type", alertType)
    .not("n8n_webhook_url", "is", null)
    .order("updated_at", { ascending: false })
    .limit(1);
  if (error) return { url: null, error: true };
  const url = data?.[0]?.n8n_webhook_url ?? null;
  return {
    url: typeof url === "string" && url.trim() !== "" ? url : null,
    error: false,
  };
}

/**
 * Destino efetivo do teste n8n: a URL gravada em alert_configurations sempre
 * vence o corpo. Se o alerta nao tem URL configurada, o corpo pode informar uma
 * desde que seja **https** e o host seja o mesmo do webhook configurado em
 * outro alerta - nunca um host arbitrario (era o SSRF: o servidor fazia POST em
 * 127.0.0.1 ou em qualquer endereco interno a pedido do caller).
 */
export function resolveN8nTarget(
  configuredUrl: string | null,
  bodyUrl: string | undefined,
  knownHosts: readonly string[],
): { url: string | null; error: boolean } {
  if (configuredUrl) return { url: configuredUrl, error: false };
  if (!bodyUrl) return { url: null, error: false };
  const alvo = hostHttps(bodyUrl);
  if (!alvo) return { url: null, error: true };
  if (!knownHosts.includes(alvo)) return { url: null, error: true };
  return { url: bodyUrl, error: false };
}

function hostHttps(valor: string): string | null {
  try {
    const u = new URL(valor);
    return u.protocol === "https:" ? u.hostname : null;
  } catch {
    return null;
  }
}

/** Hosts de n8n ja usados em algum alerta - a allowlist de destino. */
export async function listKnownWebhookHosts(
  supabase: WebhookLookupClient,
): Promise<readonly string[]> {
  const { data, error } = await supabase
    .from("alert_configurations")
    .select("n8n_webhook_url")
    .not("n8n_webhook_url", "is", null)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error || !data) return [];
  const hosts = new Set<string>();
  for (const linha of data) {
    const h = hostHttps(String(linha.n8n_webhook_url ?? ""));
    if (h) hosts.add(h);
  }
  return [...hosts];
}
