import { useCallback, useEffect, useRef } from 'react';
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

  // A guarda de duplicidade vale so enquanto o pedido ainda nao apareceu na URL:
  // quando a URL ja reflete o valor pedido (inclusive depois de um render), o
  // registro e limpo. Sem isso, fechar o wizard com o Voltar (que devolve a
  // mesma URL base) e reabri-lo era engolido pela guarda.
  useEffect(() => {
    const pendente = ultimoPedido.current;
    if (!pendente) return;
    const alvo = pendente.valor === padrao ? null : pendente.valor;
    if (searchParams.get(chave) === alvo) ultimoPedido.current = null;
  }, [chave, padrao, searchParams]);

  // O navegador muda a URL (Voltar/Avancar) antes de o React re-renderizar: ate
  // o render chegar, o handler ainda e o do render antigo e enxerga a URL
  // antiga. A marca de popstate impede que a guarda "valor ja na URL" engula o
  // clique feito nessa janela (ex.: Voltar fecha o wizard e reabrir em seguida).
  const voltouPeloNavegador = useRef(false);
  useEffect(() => {
    const aoVoltar = () => { voltouPeloNavegador.current = true; };
    window.addEventListener('popstate', aoVoltar);
    return () => window.removeEventListener('popstate', aoVoltar);
  }, []);

  const setValor = useCallback((proximo: T) => {
    // O Radix (Tabs, Select) chama `onValueChange` duas vezes no mesmo clique
    // (mousedown e focus). Sem esta guarda a troca de aba empilha duas entradas
    // identicas e o Voltar do navegador nao desfaz nada. O par (URL da closure,
    // valor) identifica o disparo repetido sem depender de efeito: se a URL ja
    // renderizou, o valor ja esta la; se o Voltar mudou a URL, o `base` muda e
    // o proximo clique passa.
    if (!voltouPeloNavegador.current) {
      if (searchParams.get(chave) === (proximo === padrao ? null : proximo)) return;
      const anterior = ultimoPedido.current;
      if (anterior && anterior.base === base && anterior.valor === proximo) return;
    }
    voltouPeloNavegador.current = false;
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
