/**
 * Preferencia do sistema por menos movimento (`prefers-reduced-motion`).
 *
 * Ate a etapa 87 isso vinha do `useReducedMotion` do framer-motion; com a lib
 * fora do bundle inicial a leitura e feita direto do `matchMedia`, que e a
 * mesma fonte que o CSS usa.
 */
export function prefereMenosMovimento(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
/**
 * UX-060: `reduced-motion 'on'` em /preferences vence o SO (ver index.css);
 * a View Transitions so roda quando nem o usuario nem o sistema pediram para
 * reduzir o movimento.
 */
export function deveAnimarTrocaDeRota(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.dataset.reducedMotion === 'on') {
    return false;
  }
  return !prefereMenosMovimento();
}
