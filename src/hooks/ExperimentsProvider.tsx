import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';
import { FLAG_NAV_AB, flagAtiva } from '@/lib/flags';
import type { AtribuicaoDeExperimento } from '@/lib/experiment';
import { ExperimentosContext, type ContextoDeExperimentos } from '@/hooks/experimentoContexto';

/**
 * Etapa 178: fornece o `userId` (hash estavel) e as atribuicoes que as telas
 * sortearam. Nao consulta tabela nova nem servico externo; a flag `nav-ab`
 * (padrao ligado, como `nav-v2`) e o kill-switch: desligada, ninguem sai do
 * comportamento atual.
 */
export function ExperimentsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { data: flags } = useFeatureFlags();
  const ativo = flagAtiva(flags, FLAG_NAV_AB, true);
  const [atribuicoes, setAtribuicoes] = useState<readonly AtribuicaoDeExperimento[]>([]);

  const registrar = useCallback((atribuicao: AtribuicaoDeExperimento) => {
    setAtribuicoes((anteriores) =>
      anteriores.some((item) => item.chave === atribuicao.chave && item.variante === atribuicao.variante)
        ? anteriores
        : [...anteriores, atribuicao],
    );
  }, []);

  const valor = useMemo<ContextoDeExperimentos>(
    () => ({ userId: ativo ? (user?.id ?? null) : null, atribuicoes: ativo ? atribuicoes : [], registrar }),
    [ativo, user?.id, atribuicoes, registrar],
  );

  return <ExperimentosContext.Provider value={valor}>{children}</ExperimentosContext.Provider>;
}
