import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * UX-149: guarda na URL o item aberto em modal/detalhe (`?<chave>=<id>`).
 *
 * O modal deixa de ser estado solto da tela: F5 e link compartilhado reabrem
 * o mesmo item, e fechar o modal limpa so esse parametro, preservando filtros.
 *
 * `abrir` usa replace para nao empilhar uma entrada de historico por modal;
 * `fechar` tambem usa replace para o botao Voltar nao reabrir o que foi fechado.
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
      { replace: true },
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
      { replace: true },
    );
  }, [chave, setSearchParams]);

  return [valor, abrir, fechar] as const;
}
