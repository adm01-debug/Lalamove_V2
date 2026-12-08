import { useCallback } from 'react';

/**
 * Foco programatico quando o campo aparece. Substitui o `autoFocus` (bloqueado por
 * `jsx-a11y/no-autofocus`) sem mudar o fluxo: use so em campo revelado por acao do
 * usuario ou no primeiro campo de um formulario que ele acabou de abrir.
 */
export function useFocusOnMount<T extends HTMLElement>() {
  return useCallback((node: T | null) => {
    node?.focus();
  }, []);
}
