/**
 * M-037: `/v3/cities` tem limite de 300 requisicoes por janela (docs/LALAMOVE_API_V3.md).
 * O painel de saude consulta a sonda a cada render/retry, entao sem cache o health
 * check consumiria a quota das cotacoes. Aqui a resposta e reaproveitada por `ttlMs`.
 */
const CACHE = new Map<string, { valor: unknown; expiraEm: number }>();

export async function comCache<T>(chave: string, ttlMs: number, buscar: () => Promise<T>): Promise<T> {
  const agora = Date.now();
  const guardado = CACHE.get(chave);
  if (guardado && guardado.expiraEm > agora) return guardado.valor as T;
  const valor = await buscar();
  CACHE.set(chave, { valor, expiraEm: agora + ttlMs });
  return valor;
}

/** Usado nos testes para nao vazar estado entre casos. */
export function limparCache(): void {
  CACHE.clear();
}
