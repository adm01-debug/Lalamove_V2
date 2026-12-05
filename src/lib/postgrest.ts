import { escapeFilterValue } from './orderSearch';

/**
 * Escapa um valor de busca para uso em filtros `ilike` do PostgREST.
 *
 * PostgREST interpreta `,`, `(`, `)` e `.` como estrutura no filtro `.or(...)`
 * e `\` como escape. Sem escapar, um termo de usuário como `a,b)c` quebra a
 * consulta (HTTP 400) ou injeta uma condição arbitrária.
 *
 * O valor NÃO é mutilado: os caracteres com significado recebem `\`, então
 * `Silva, Maria` continua sendo "Silva, Maria" e encontra o cliente — apagar
 * os caracteres faria a busca devolver resultado errado em vez de erro.
 *
 * Etapa 247: esta era uma segunda implementacao do mesmo escape (removia os
 * caracteres); agora delega para o helper unico de `orderSearch`, que a busca
 * de pedidos ja usava.
 */
export function escapeIlike(value: string): string {
  return escapeFilterValue(value);
}

/**
 * Monta um filtro `.or(...)` com `ilike` para vários campos.
 *
 * Retorna uma string no formato `campo1.ilike.%termo%,campo2.ilike.%termo%`.
 * Cada valor é passado por `escapeIlike` antes de interpolar.
 */
export function buildOrIlike(fields: string[], value: string): string {
  const term = `%${escapeIlike(value)}%`;
  return fields.map((f) => `${f}.ilike.${term}`).join(',');
}