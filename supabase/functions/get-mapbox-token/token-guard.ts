// Guarda do token de mapa entregue ao navegador.
//
// O `MAPBOX_ACCESS_TOKEN` vai para o bundle e para o `localStorage` do operador;
// por isso ele tem de ser o token PUBLICAVEL (`pk.`). Um token secreto (`sk.`)
// configurado nesse nome de secret vazaria para qualquer visitante do painel —
// e, com ele, a cota e o faturamento da conta Mapbox.
//
// MB-002/MB-088: a evidencia da auditoria dizia que nada no codigo checava o
// prefixo. A checagem existe aqui.

export type PublicTokenCheck =
  | { ok: true }
  | { ok: false; reason: 'missing' | 'not-public' };

export function checkPublicMapboxToken(
  token: string | null | undefined,
): PublicTokenCheck {
  const value = (token ?? '').trim();
  if (!value) return { ok: false, reason: 'missing' };
  if (!value.startsWith('pk.')) return { ok: false, reason: 'not-public' };
  return { ok: true };
}
