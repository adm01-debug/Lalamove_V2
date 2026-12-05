export const BITRIX24_CONNECTED = "bitrix24_connected";
export const BITRIX24_ERROR = "bitrix24_error";

/**
 * Valida a origem de um `postMessage` do OAuth do Bitrix24.
 *
 * O callback é servido pela edge function `bitrix24-oauth-callback`, que roda na
 * origem do projeto Supabase (o redirect OAuth aponta para
 * `SUPABASE_URL/functions/v1/bitrix24-oauth-callback` — etapa 280: `bitrix24-sync`
 * tem verify_jwt = true e respondia 401 ao GET de navegador do Bitrix24).
 * Por isso a whitelist aceita tanto a origem da própria página quanto a do Supabase.
 */
export function isTrustedBitrix24Origin(eventOrigin: string, pageOrigin: string, supabaseUrl: string): boolean {
  const supabaseOrigin = safeOrigin(supabaseUrl);
  return eventOrigin === pageOrigin || (supabaseOrigin !== null && eventOrigin === supabaseOrigin);
}

function safeOrigin(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}
