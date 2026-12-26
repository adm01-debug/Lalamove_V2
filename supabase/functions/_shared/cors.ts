// Shared CORS headers for Edge Functions (etapa 058 / B-004).
//
// Antes: `allowedOrigins[0]` devolvia sempre a PRIMEIRA origem configurada —
// com dois domínios (produção + preview da Vercel) o segundo quebrava por CORS
// sem mensagem útil — e sem `ALLOWED_ORIGINS` o header saía como `*`, deixando
// qualquer site chamar as edges a partir do navegador de um usuário logado.
//
// Agora a origem é decidida por requisição: só ecoa o `Origin` quando ele está
// na lista de `ALLOWED_ORIGINS`, e sempre com `Vary: Origin` — sem isso uma
// resposta cacheada para uma origem passaria a ser servida para outra.
//
// `ALLOWED_ORIGINS` está definido no projeto (prod + preview). Se faltar, a
// resposta sai SEM `Access-Control-Allow-Origin`: o front quebra de forma
// visível em vez de abrir a API para qualquer site. Chamadas servidor-a-servidor
// (sem `Origin`) não são afetadas — o header só importa para o navegador.

const ORIGENS_PERMITIDAS: string[] = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter((o) => o.length > 0);

/** Origem a ecoar na resposta, ou `null` quando não é permitida. */
export function corsOrigin(req: Request): string | null {
  const origin = req.headers.get('origin');
  if (!origin) return null;
  if (ORIGENS_PERMITIDAS.length === 0) return null;
  return ORIGENS_PERMITIDAS.includes(origin) ? origin : null;
}

/**
 * Cabeçalhos de CORS para a requisição. `Vary: Origin` entra sempre — inclusive
 * quando a origem é recusada — para o cache não servir a resposta de uma origem
 * a outra.
 */
export function corsFor(req: Request): Record<string, string> {
  const origin = corsOrigin(req);
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version, x-lalamove-signature, x-request-id, x-contract-version',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
    'Access-Control-Max-Age': '86400',
    // Sem isto o navegador esconde do front a versao negociada e os avisos de
    // descontinuacao (`Warning: 299`, RFC 7234; `Sunset`, RFC 8594) que
    // `jsonResponse` ja manda — ver _shared/contract.ts > deprecationNotice.
    'Access-Control-Expose-Headers': 'x-contract-version, warning, sunset, x-request-id',
    'Vary': 'Origin',
  };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

/**
 * @deprecated Use `corsFor(req)`. Mantido só para não quebrar código que ainda
 * importa o valor fixo; reflete a primeira origem permitida.
 */
export const corsHeaders = {
  'Access-Control-Allow-Origin': ORIGENS_PERMITIDAS[0] ?? '',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version, x-lalamove-signature, x-request-id, x-contract-version',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
  'Access-Control-Max-Age': '86400',
  'Vary': 'Origin',
};
