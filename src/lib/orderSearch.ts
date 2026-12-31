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
 * Vírgula separa filtros, parêntese abre grupo e ponto separa coluna de
 * operador: qualquer um deles vindo do usuário quebrava ou reescrevia o filtro
 * (`.or()` com `a,b` vira dois filtros).
 *
 * Contudo, escapar cada caractere com `\` NÃO funciona: o PostgREST recusa
 * `ilike.%Silva\, Maria%` com `PGRST100` (400, "unexpected %") — verificado
 * contra o banco em 12/12/2026. O valor só sobrevive inteiro entre aspas duplas,
 * `ilike."%Silva, Maria%"`, e aí só `"` e `\` precisam de escape.
 *
 * `%`, `_` e `\` digitados são texto, não curinga: ganham o escape do LIKE antes
 * do escape das aspas (sem isso "100%" trazia "1000" e `c\d` não achava `c\d`).
 * `*` continua curinga: o PostgREST o troca por `%` e não oferece escape.
 */
export function escapeFilterValue(term: string): string {
  const literal = term.replace(/[\\%_]/g, '\\$&');
  const dentro = literal.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"%${dentro}%"`;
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
  const grupos = terms.map((term) => columns.map((col) => `${col}.ilike.${term}`).join(','));
  // Uma palavra: OU entre colunas. Várias palavras: cada uma precisa bater em
  // alguma coluna (E entre elas) — agrupar com `()` dentro de `.or()` fazia OU,
  // então "joao silva" trazia todo mundo que tinha só um dos dois nomes.
  return grupos.length === 1 ? grupos[0] : `and(${grupos.map((g) => `or(${g})`).join(',')})`;
}
