import { useCallback, useEffect, useMemo, useState } from 'react';

interface OpcoesListaProgressiva {
  /** Quantidade acrescentada a cada rolagem/botao. */
  passo?: number;
  /** Quantidade renderizada na primeira pintura. */
  inicial?: number;
}

const PASSO_PADRAO = 30;

/**
 * Etapa 90: as listas do sistema chegam inteiras do banco (motoristas, contatos,
 * historico de notificacoes, contatos do seletor de pedido) e renderizavam uma
 * linha/card por registro. Uma conta com 900 motoristas montava 900 cards, cada
 * um com swipe, checkbox e tooltip, antes de o usuario ver o primeiro.
 *
 * Aqui a tela mostra `inicial` registros e cresce `passo` por vez: quando a
 * sentinela entra na viewport (rolagem) ou quando o usuario aciona o botao
 * "Mostrar mais". `visiveis` nunca passa de `total`, entao filtrar a lista
 * reduz o DOM sozinho, sem estado extra.
 *
 * O corte e de renderizacao, nao de dados: "selecionar todos" e exportacao
 * continuam usando a lista completa que a tela ja tem.
 */
export function useListaProgressiva(
  total: number,
  { passo = PASSO_PADRAO, inicial = passo }: OpcoesListaProgressiva = {},
) {
  const totalSeguro = Number.isFinite(total) ? Math.max(0, Math.trunc(total)) : 0;
  const [quantidade, setQuantidade] = useState(() => Math.min(inicial, totalSeguro));
  const [sentinela, setSentinela] = useState<HTMLDivElement | null>(null);

  const visiveis = Math.min(quantidade, totalSeguro);
  const restantes = Math.max(0, totalSeguro - visiveis);
  const temMais = restantes > 0;

  const carregarMais = useCallback(() => {
    setQuantidade((atual) => Math.min(totalSeguro, atual + passo));
  }, [passo, totalSeguro]);

  /** Callback ref: `<div ref={sentinelaRef} />`. Guardar o no em estado faz o
   * efeito abaixo rodar quando a sentinela entra/sai da tela montada. */
  const sentinelaRef = useCallback((no: HTMLDivElement | null) => setSentinela(no), []);

  useEffect(() => {
    if (!sentinela || !temMais) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((entrada) => entrada.isIntersecting)) carregarMais();
      },
      { rootMargin: '200px' },
    );
    observador.observe(sentinela);
    return () => observador.disconnect();
  }, [sentinela, carregarMais, temMais]);

  // Tupla, e nao um objeto unico: o lint de refs do React (`react-hooks/refs`)
  // acusa qualquer leitura de um objeto que carrega um ref como acesso a ref
  // durante o render. Separado, a tela usa `estado` no JSX e `sentinelaRef` so
  // no `ref`.
  const estado = useMemo(
    () => ({ visiveis, restantes, temMais, carregarMais }),
    [visiveis, restantes, temMais, carregarMais],
  );
  return [estado, sentinelaRef] as const;
}
