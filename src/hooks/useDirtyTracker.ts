import { useMemo } from 'react';

/**
 * UX-127: o estado e comparado com o valor inicial — o mesmo objeto usado por
 * `resetForm`, entao depois de limpar o formulario ele volta a dar `false`.
 * `JSON.stringify` basta porque todos os formularios guardam apenas escalares e
 * arrays de string; nenhum tem Date ou Map.
 */
export function useDirtyTracker(atual: unknown, inicial: unknown): boolean {
  return useMemo(() => JSON.stringify(atual) !== JSON.stringify(inicial), [atual, inicial]);
}
