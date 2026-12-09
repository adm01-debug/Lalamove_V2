import { useEffect, useMemo } from 'react';

/**
 * UX-127: o estado e comparado com o valor inicial — o mesmo objeto usado por
 * `resetForm`, entao depois de limpar o formulario ele volta a dar `false`.
 * `JSON.stringify` basta porque todos os formularios guardam apenas escalares e
 * arrays de string; nenhum tem Date ou Map.
 */
export function useDirtyTracker(atual: unknown, inicial: unknown): boolean {
  return useMemo(() => JSON.stringify(atual) !== JSON.stringify(inicial), [atual, inicial]);
}

/**
 * UX-126 / UX-127: F5, fechar aba e recarregar pedem confirmacao do navegador
 * enquanto houver dado nao salvo. `useBlocker` nao serve: o app usa
 * `BrowserRouter`, nao data router.
 */
export function useGuardDeSaida(sujo: boolean): void {
  useEffect(() => {
    if (!sujo) return;
    const aoSair = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', aoSair);
    return () => window.removeEventListener('beforeunload', aoSair);
  }, [sujo]);
}
