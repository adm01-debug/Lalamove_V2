// Leitura de cabeçalhos do login-guard. Fica fora do `index.ts` porque o
// `Deno.serve` de topo sobe um servidor e impede testar os helpers.

/** Primeiro endereço da cadeia `x-forwarded-for`; sem header, `null` (RPC trata como desconhecido). */
export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim() ?? "";
  return first.length > 0 && first.length <= 64 ? first : null;
}

/** Cabe num text, e serve para a detecção de "mesmo navegador". */
export function clientUserAgent(headers: Headers): string | null {
  const ua = (headers.get("user-agent") ?? "").trim();
  return ua.length > 0 ? ua.slice(0, 400) : null;
}