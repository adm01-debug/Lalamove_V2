import { useEffect, useMemo } from 'react';
import { atribuirExperimento, type AtribuicaoDeExperimento } from '@/lib/experiment';
import { useExperimentContext } from '@/hooks/experimentoContexto';

/**
 * Etapa 178 (UX-178): `useExperiment('back-button-label', ['icone', 'icone+texto'])`
 * devolve a variante estavel do usuario e a registra no contexto, para que os
 * eventos de navegacao carreguem o braco em `via` e `variante`.
 *
 * Fora de sessao (`userId` nulo) ou com lista vazia, `atribuicao` e `null`:
 * a tela segue no comportamento atual em vez de entrar em grupo inventado.
 */
export function useExperiment(
  chave: string,
  variantes: readonly string[],
): { variante: string | null; indice: number | null; atribuicao: AtribuicaoDeExperimento | null } {
  const { userId, registrar } = useExperimentContext();
  const assinatura = variantes.join('|');

  const atribuicao = useMemo(
    () => atribuirExperimento(chave, assinatura.split('|'), userId),
    [chave, assinatura, userId],
  );

  useEffect(() => {
    if (atribuicao) registrar(atribuicao);
  }, [atribuicao, registrar]);

  return {
    variante: atribuicao?.variante ?? null,
    indice: atribuicao?.indice ?? null,
    atribuicao,
  };
}
