/**
 * fetch com prazo. Um provedor pendurado (e-mail, Slack, Bitrix24, n8n,
 * WhatsApp) sem `AbortController` trava a edge function ate o limite da
 * plataforma — e, em `send-notification`, os destinatarios seguintes do laco
 * nunca sao chamados.
 *
 * Extraido de `_shared/channels/sms.ts` (postJson) para nao existirem duas
 * copias do mesmo padrao.
 */

export const DEFAULT_TIMEOUT_MS = 10_000;

export interface JsonPostResult {
  ok: boolean;
  status: number;
  statusText: string;
  json: unknown;
  detail: string;
}

export interface JsonPostOptions {
  /** Headers extras; `Content-Type: application/json` ja entra e pode ser sobrescrito. */
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** Injetavel para teste com `fetch` que nunca resolve. */
  fetchImpl?: typeof fetch;
}

export function timeoutError(ms: number): string {
  return `API timeout apos ${ms} ms`;
}

export async function postJson(
  url: string,
  headers: Record<string, string> | undefined,
  body: unknown,
  timeoutMs: number,
  doFetch: typeof fetch,
): Promise<JsonPostResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await doFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const detail = response.ok ? "" : await response.text().catch(() => "");
    const json = response.ok ? await response.json().catch(() => null) : null;
    return { ok: response.ok, status: response.status, statusText: response.statusText, json, detail };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Variante para provedores que nao recebem JSON (Slack manda texto,
 * Bitrix24 manda query string na URL). Os headers ficam 100% a cargo do
 * chamador — nao injeta `Content-Type`.
 */
export async function postRaw(
  url: string,
  init: { headers?: Record<string, string>; body?: BodyInit },
  timeoutMs: number,
  doFetch: typeof fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await doFetch(url, {
      method: "POST",
      headers: init.headers,
      body: init.body,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/** GET com prazo, para os provedores consultados por URL. */
export async function getComPrazo(
  url: string,
  init: { headers?: Record<string, string> },
  timeoutMs: number,
  doFetch: typeof fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await doFetch(url, { method: "GET", headers: init.headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
