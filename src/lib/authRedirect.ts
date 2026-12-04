/**
 * Destino após o login a partir de `location.state.from`. Só caminho interno:
 * `//host` e `/\host` são protocol-relative e levariam o usuário para fora do app.
 */
export function resolveRedirectFrom(state: unknown): string {
  const path = (state as { from?: { pathname?: string } } | null | undefined)?.from?.pathname;
  if (typeof path !== 'string' || !path.startsWith('/')) return '/';
  if (path.startsWith('//') || path.startsWith('/\\')) return '/';
  return path;
}

