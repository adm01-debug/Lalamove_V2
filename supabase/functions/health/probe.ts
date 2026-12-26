export const CACHE_TTL_MS = 10_000;

/**
 * Guarda a promessa (e nao so o resultado): requisicoes simultaneas dividem a
 * mesma consulta e a falha tambem fica em cache, para nao martelar um banco que
 * ja esta caindo.
 */
export function criarSonda(
  consultar: () => Promise<boolean>,
  ttlMs: number = CACHE_TTL_MS,
  agora: () => number = Date.now,
): () => Promise<boolean> {
  let ultima: { ok: Promise<boolean>; expiraEm: number } | null = null;
  return () => {
    if (ultima && agora() < ultima.expiraEm) return ultima.ok;
    const ok = consultar().catch(() => false);
    ultima = { ok, expiraEm: agora() + ttlMs };
    return ok;
  };
}
