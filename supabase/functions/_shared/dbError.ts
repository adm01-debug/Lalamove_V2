/** Erro devolvido pelo supabase-js em `{ error }` (PostgREST ou rede). */
export type ErroDeBanco = { code?: string | null; message?: string } | null | undefined;

/**
 * Falha que vale repetir: rede (sem SQLSTATE), conexao, deadlock, recursos,
 * timeout e PostgREST sem banco. Erro de dado, permissao ou schema se repete
 * igual, e reenviar so queima as tentativas do remetente.
 */
export function erroTransitorio(error: ErroDeBanco): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  if (code.startsWith('PGRST')) return code.startsWith('PGRST00');
  if (/^(?=.*\d)[0-9A-Z]{5}$/.test(code)) return /^(08|40|53|57|58)|^55P03$/.test(code);
  return true;
}

/** Ate 3 tentativas. So para escrita idempotente. */
export async function repetirSeTransitorio<R extends { error: ErroDeBanco }>(
  operacao: () => PromiseLike<R>,
  esperaMs = 200,
): Promise<R> {
  let resultado = await operacao();
  for (let tentativa = 1; tentativa < 3 && erroTransitorio(resultado.error); tentativa++) {
    await new Promise((resolve) => setTimeout(resolve, esperaMs * tentativa));
    resultado = await operacao();
  }
  return resultado;
}
