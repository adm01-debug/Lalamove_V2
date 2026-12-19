import { useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Contrato unico de query params de tela (UX-145). Guarda um filtro na URL
 * (`?chave=valor`) para que o F5 e o link copiado reproduzam a tela. Valor igual
 * ao padrao nao vai para a URL, mantendo-a curta. Nomes usados hoje: `q`,
 * `status`, `severity`, `page`, `size`, `aba` e `filtros` — ver
 * docs/UX_QUERY_PARAMS.md.
 *
 * Etapa 153: `{ replace: true }` para filtro (o historico guarda passos do
 * usuario, nao cada tecla/select); o padrao (push) e para mudanca de aba.
 */
export function useSearchParamsState<T extends string>(
  chave: string,
  padrao: T,
  valoresValidos?: readonly T[],
  opcoes: { replace?: boolean; resetar?: readonly string[] } = {},
): readonly [T, (proximo: T) => void] {
  const { replace = false, resetar } = opcoes;
  const [searchParams, setSearchParams] = useSearchParams();

  const daUrl = searchParams.get(chave) as T | null;
  const valor: T = daUrl && (!valoresValidos || valoresValidos.includes(daUrl)) ? daUrl : padrao;

  const base = searchParams.toString();
  const ultimoPedido = useRef<{ base: string; valor: T } | null>(null);

  const setValor = useCallback((proximo: T) => {
    // O Radix (Tabs, Select) chama `onValueChange` duas vezes no mesmo clique
    // (mousedown e focus). Sem esta guarda a troca de aba empilha duas entradas
    // identicas e o Voltar do navegador nao desfaz nada. O par (URL da closure,
    // valor) identifica o disparo repetido sem depender de efeito: se a URL ja
    // renderizou, o valor ja esta la; se o Voltar mudou a URL, o `base` muda e
    // o proximo clique passa.
    if (searchParams.get(chave) === (proximo === padrao ? null : proximo)) return;
    const pendente = ultimoPedido.current;
    if (pendente && pendente.base === base && pendente.valor === proximo) return;
    ultimoPedido.current = { base, valor: proximo };
    setSearchParams((params) => {
      const novo = new URLSearchParams(params);
      if (proximo === padrao) novo.delete(chave);
      else novo.set(chave, proximo);
      // Filtro que muda o conjunto de resultados invalida a pagina atual.
      if (resetar) for (const outra of resetar) novo.delete(outra);
      return novo;
    }, { replace });
  }, [base, chave, padrao, resetar, replace, searchParams, setSearchParams]);

  return [valor, setValor] as const;
}
