/**
 * Item 697 (AI-5.4): URL canonica do webhook da Lalamove neste ambiente.
 * A Lalamove nao tem GET /webhook (405); a edge lalamove-api guarda em
 * `lalamove_webhook_config` o que foi registrado via PATCH /v3/webhook.
 */
export function urlWebhookLalamove(): string {
  const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '') ?? '';
  return base ? `${base}/functions/v1/lalamove-webhook` : '';
}
