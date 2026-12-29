import { createContext, useContext } from 'react';
import type { AtribuicaoDeExperimento } from '@/lib/experiment';

/** Etapa 178: quem esta logado e quais bracos as telas ja sortearam. */
export interface ContextoDeExperimentos {
  userId: string | null;
  atribuicoes: readonly AtribuicaoDeExperimento[];
  registrar: (atribuicao: AtribuicaoDeExperimento) => void;
}

/**
 * Fora de um provider (telas publicas, testes isolados) nao ha usuario nem
 * atribuicao: nenhuma tela quebra e todas ficam no comportamento atual.
 */
export const ExperimentosContext = createContext<ContextoDeExperimentos>({
  userId: null,
  atribuicoes: [],
  registrar: () => {},
});

export function useExperimentContext(): ContextoDeExperimentos {
  return useContext(ExperimentosContext);
}
