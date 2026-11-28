/** Cliente minimo usado por resolveN8nWebhook (leitura de uma coluna com filtro). */
export interface WebhookLookupClient {
  from(table: string): {
    select(cols: string): {
      eq(col: string, value: string): {
        not(col: string, op: string, value: unknown): {
          order(
            col: string,
            opts: { ascending: boolean },
          ): {
            limit(n: number): PromiseLike<{
              data: Array<{ n8n_webhook_url: string | null }> | null;
              error: unknown;
            }>;
          };
        };
      };
    };
  };
}

/**
 * Cliente de leitura de `alert_configurations` por `alert_type`, usado pelo
 * allowlist de destinatarios (etapa 032). Separado do formato acima porque este
 * nao filtra por `not null` — a configuracao existe mesmo com destino vazio.
 */
export interface AlertConfigLookupClient {
  from(table: string): {
    select(cols: string): {
      eq(col: string, value: string): {
        limit(n: number): PromiseLike<{
          data: Array<Record<string, unknown>> | null;
          error: unknown;
        }>;
        // Cadeia completa de resolveN8nWebhook (eq -> not -> order -> limit).
        not?(col: string, op: string, value: unknown): unknown;
      };
    };
  };
}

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
