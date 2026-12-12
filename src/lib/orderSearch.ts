/**
 * Busca de pedidos.
 *
 * A lista de pedidos pagina no servidor: o banco devolve 20 por vez. Por isso a
 * busca NÃO pode ser local (Fuse) — filtrar só o que já está na página faz o
 * operador procurar um pedido da página 7 na página 1 e concluir que ele não
 * existe.
 *
 * Também não pode ser a sintaxe estendida do Fuse (`^x`, `x$`, `=x`, `!x`):
 * `^ORD-` não é substring de nada, o `ilike` do banco devolvia zero linhas e o
 * operador via "Nenhum pedido encontrado".
 *
 * Regra: o termo vai para o banco como ilike em três colunas, com escape do
 * valor. Termos separados por espaço valem como E (cada um precisa bater em
 * algo).
 */

/** Operadores da sintaxe estendida — não têm efeito na busca de pedidos. */
export const UNSUPPORTED_OPERATORS = ['=', '^', '$', '!', "'", '|', '~'] as const;

/**
 * Escapa um valor para o filtro PostgREST (`or`/`ilike`).
 *
 * Vírgula separa filtros, parêntese abre grupo, ponto separa coluna de
 * operador e asterisco é curinga do ilike: qualquer um deles vindo do usuário
 * quebrava ou reescrevia o filtro (`.or()` com `a,b` vira dois filtros).
 */
export function escapeFilterValue(term: string): string {
  return term.replace(/[\\%_,()*]/g, (ch) => `\\${ch}`).replace(/\./g, '\\.');
}

/** Quebra o termo digitado em palavras, descartando o que for vazio. */
export function splitSearchTerms(raw: string): string[] {
  return raw.trim().split(/\s+/).filter(Boolean);
}

/** true quando o termo ainda usa um operador da sintaxe do Fuse. */
export function usesUnsupportedOperator(raw: string): boolean {
  return UNSUPPORTED_OPERATORS.some((op) => raw.includes(op));
}

/**
 * Monta o filtro `or` do PostgREST: cada palavra precisa aparecer em pelo menos
 * uma das colunas (E entre palavras, OU entre colunas).
 *
 * Devolve `null` quando não há nada a filtrar.
 */
export function buildOrdersFilter(
  raw: string,
  columns: readonly string[] = ['lalamove_id', 'customer_name', 'internal_order_id'],
): string | null {
  const terms = splitSearchTerms(raw).map(escapeFilterValue);
  if (terms.length === 0) return null;
  return terms
    .map((term) => columns.map((col) => `${col}.ilike.%${term}%`).join(','))
    .map((group) => (terms.length > 1 ? `(${group})` : group))
    .join(',');
}
