import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * UX-146: a busca global (`useCommandPaletteSearch`) gera links com `?highlight=<uuid>`
 * para /orders, /drivers, /alerts e /approvals, mas nenhuma página lia o parâmetro —
 * o resultado da busca caía na lista sem abrir nem destacar o item.
 *
 * O id é consumido uma vez: depois de abrir o detalhe a página remove o parâmetro,
 * para que recarregar ou voltar não reabra o mesmo item indefinidamente.
 */
export function useHighlightParam(): { highlightId: string | null; clearHighlight: () => void } {
  const [searchParams, setSearchParams] = useSearchParams();
  const highlightId = searchParams.get('highlight');

  const clearHighlight = useCallback(() => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('highlight');
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  return { highlightId, clearHighlight };
}
