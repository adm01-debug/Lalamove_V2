import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Contrato unico de query params de tela (UX-145). Guarda um filtro na URL
 * (`?chave=valor`) para que o F5 e o link copiado reproduzam a tela. Valor igual
 * ao padrao nao vai para a URL, mantendo-a curta. Nomes usados hoje: `q`,
 * `status`, `severity`, `page`, `size`, `aba` e `filtros` — ver
 * docs/UX_QUERY_PARAMS.md.
 */
export function useSearchParamsState<T extends string>(
  chave: string,
  padrao: T,
  valoresValidos?: readonly T[],
): readonly [T, (proximo: T) => void] {
  const [searchParams, setSearchParams] = useSearchParams();

  const daUrl = searchParams.get(chave) as T | null;
  const valor: T = daUrl && (!valoresValidos || valoresValidos.includes(daUrl)) ? daUrl : padrao;

  const setValor = useCallback((proximo: T) => {
    setSearchParams((params) => {
      const novo = new URLSearchParams(params);
      if (proximo === padrao) novo.delete(chave);
      else novo.set(chave, proximo);
      return novo;
    });
  }, [chave, padrao, setSearchParams]);

  return [valor, setValor] as const;
}
