// Cabecalhos que o proxy manda ao lalamove-webhook. Lista fechada e sem
// credencial: o webhook e `verify_jwt = false` e quem autentica e a HMAC.
export function cabecalhosDeRepasse(origem: Headers): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': origem.get('content-type') || 'application/json',
    // Etapa 048: a assinatura v3 cobre o caminho registrado na Lalamove. Dentro do
    // runtime o pathname chega sem `/functions/v1`, entao vai o caminho publico.
    'x-original-path': '/functions/v1/llm-wh',
  };

  const assinatura = origem.get('x-lalamove-signature');
  if (assinatura) headers['x-lalamove-signature'] = assinatura;

  // O webhook usa o primeiro endereco como chave de rate limit, entao so segue o
  // IP que a borda mediu, nunca a cadeia que o chamador escreveu.
  const ip = origem.get('cf-connecting-ip')?.trim() ||
    origem.get('x-forwarded-for')?.split(',').pop()?.trim();
  if (ip) headers['x-forwarded-for'] = ip;

  return headers;
}
