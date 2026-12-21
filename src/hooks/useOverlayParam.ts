import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * UX-149: guarda na URL o item aberto em modal/detalhe (`?<chave>=<id>`).
 *
 * O modal deixa de ser estado solto da tela: F5 e link compartilhado reabrem
 * o mesmo item, e fechar o modal limpa so esse parametro, preservando filtros.
 *
 * Etapas 146/150: `abrir` empilha (push) e `fechar` empilha (push) — o Voltar
 * do navegador desfaz exatamente um passo: depois de abrir, fecha; depois de
 * fechar (Esc, X, backdrop), reabre. `replace` fazia o Voltar sair da tela com
 * o modal aberto e nunca desfazer um Esc.
 */
export function useOverlayParam(
  chave: string,
): readonly [string | null, (id: string) => void, () => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const bruto = searchParams.get(chave);
  const valor = bruto && bruto.length > 0 ? bruto : null;

  const abrir = useCallback((id: string) => {
    if (!id) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(chave, id);
        return next;
      },
      { replace: false },
    );
  }, [chave, setSearchParams]);

  const fechar = useCallback(() => {
    setSearchParams(
      (prev) => {
        if (!prev.has(chave)) return prev;
        const next = new URLSearchParams(prev);
        next.delete(chave);
        return next;
      },
      { replace: false },
    );
  }, [chave, setSearchParams]);

  return [valor, abrir, fechar] as const;
}
