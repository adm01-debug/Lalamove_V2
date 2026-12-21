// Assinatura HMAC da API da Lalamove (Doc Section 1).
//
// A fórmula `${timestamp}\r\n${method}\r\n${path}\r\n\r\n${body}` aparecia
// DUAS VEZES em index.ts (o cliente HTTP e o self-test do webhook), em
// implementações independentes e sem teste. Um `\r\n` a menos ou o corpo
// serializado de outro jeito faz a Lalamove recusar tudo com erro de
// autenticação — e nenhum pedido sai. Agora é uma implementação só.

/** Corpo serializado enviado no HMAC; string vazia para GET/DELETE. */
export function bodyForSignature(body: unknown): string {
  return body === undefined || body === null ? '' : JSON.stringify(body);
}

/** String canônica: `<timestamp>\r\n<METHOD>\r\n<path>\r\n\r\n<body>`. */
export function canonicalSignatureString(
  method: string,
  path: string,
  timestamp: string | number,
  body: string,
): string {
  return `${timestamp}\r\n${method}\r\n${path}\r\n\r\n${body}`;
}

/** HMAC-SHA256 em hex minúsculo. */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function generateSignature(
  secret: string,
  method: string,
  path: string,
  timestamp: string | number,
  body: string,
): Promise<string> {
  return hmacSha256Hex(secret, canonicalSignatureString(method, path, timestamp, body));
}

/** Header de autorização da Lalamove. */
export function authorizationHeader(
  apiKey: string,
  timestamp: string | number,
  signature: string,
): string {
  return `hmac ${apiKey}:${timestamp}:${signature}`;
}
