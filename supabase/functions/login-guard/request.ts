// Leitura de cabeçalhos do login-guard. Fica fora do `index.ts` porque o
// `Deno.serve` de topo sobe um servidor e impede testar os helpers.

/**
 * `cf-connecting-ip` é escrito pela borda (Cloudflare) a partir da conexão; já o primeiro item de
 * `x-forwarded-for` é o que o chamador mandou, porque o proxy só acrescenta o dele depois. O XFF
 * fica de reserva para ambiente sem a borda (local). Sem nenhum, `null` (RPC trata como desconhecido).
 */
export function clientIp(headers: Headers): string | null {
  const ip = headers.get("cf-connecting-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  return ip.length > 0 && ip.length <= 64 ? ip : null;
}

/** Cabe num text, e serve para a detecção de "mesmo navegador". */
export function clientUserAgent(headers: Headers): string | null {
  const ua = (headers.get("user-agent") ?? "").trim();
  return ua.length > 0 ? ua.slice(0, 400) : null;
}