import { useEffect } from 'react';

/**
 * UX-146: para páginas que não têm modal de detalhe (approvals), abrir o item não é
 * possível — o comportamento útil é rolar até o card e marcá-lo por alguns segundos.
 *
 * O atributo `data-highlight-id` mora no container do item; a classe
 * `highlight-target` (src/index.css) aplica o anel de destaque.
 */
export function useHighlightScroll(highlightId: string | null): void {
  useEffect(() => {
    if (!highlightId) return;
    const el = document.querySelector<HTMLElement>(
      `[data-highlight-id="${CSS.escape(highlightId)}"]`,
    );
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('highlight-target');
    const timer = setTimeout(() => el.classList.remove('highlight-target'), 2600);
    return () => {
      clearTimeout(timer);
      el.classList.remove('highlight-target');
    };
  }, [highlightId]);
}
