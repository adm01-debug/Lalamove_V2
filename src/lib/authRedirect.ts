/**
 * Destino após o login a partir de `location.state.from`. Só caminho interno:
 * `//host` e `/\host` são protocol-relative e levariam o usuário para fora do app.
 *
 * Item 511 (etapa 162): o `location` do react-router separa `search` e `hash`
 * do `pathname`; preservar os três é o que mantém um deep-link canônico
 * (`/orders?pedido=...`) funcionando deslogado -> login -> destino.
 */
export function resolveRedirectFrom(state: unknown): string {
  const from = (state as {
    from?: { pathname?: string; search?: string; hash?: string };
  } | null | undefined)?.from;
  const path = from?.pathname;
  if (typeof path !== 'string' || !path.startsWith('/')) return '/';
  if (path.startsWith('//') || path.startsWith('/\\')) return '/';
  const search = typeof from?.search === 'string' && from.search.startsWith('?') && !path.includes('?')
    ? from.search
    : '';
  const hash = typeof from?.hash === 'string' && from.hash.startsWith('#') && !path.includes('#')
    ? from.hash
    : '';
  const destino = `${path}${search}${hash}`;
  if (destino.startsWith('//') || destino.startsWith('/\\')) return '/';
  return destino;
}
