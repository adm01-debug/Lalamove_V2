// Item 181: checagem do `apiKey` que a Lalamove manda no topo do webhook.
//
// Dois nomes porque a credencial desta conta e LALAMOVE_API_KEY; o alias
// LALAMOVE_MARKET_API_KEY e o do PDF v3_Webhook_v1.5 ("apiKey = your market
// API key"). Sem nenhum dos dois configurado a checagem NAO roda: recusar todo
// evento por falta de segredo derrubaria todos os pedidos.

/** Chave da conta em uso, ou null quando nenhuma variavel esta configurada. */
export function apiKeyEsperada(
  env: (nome: string) => string | undefined = (nome) => Deno.env.get(nome),
): string | null {
  const daApi = env("LALAMOVE_API_KEY")?.trim();
  if (daApi) return daApi;
  const daConta = env("LALAMOVE_MARKET_API_KEY")?.trim();
  return daConta || null;
}

/**
 * O `apiKey` do corpo bate com a chave da conta?
 *
 * Sem chave configurada ou sem `apiKey` no corpo a resposta e `true`: a
 * autenticidade continua sendo provada pela assinatura HMAC, e o handshake de
 * registro (corpo vazio) nao tem payload para conferir.
 */
export function apiKeyConfere(
  recebida: unknown,
  esperada: string | null,
): boolean {
  if (!esperada) return true;
  if (typeof recebida !== "string" || !recebida.trim()) return true;
  return recebida.trim() === esperada;
}
