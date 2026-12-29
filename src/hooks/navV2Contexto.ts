import { createContext, useContext } from 'react';

/**
 * Item 683: rollout por etapas da navegacao v2 (View Transitions na troca de
 * rota e barra de progresso no topo). O valor vem do `NavV2Provider`, que le a
 * flag `nav-v2` na tabela `feature_flags`. Sem provider (testes/ilhas), a
 * navegacao v2 fica ligada — o comportamento atual do app ja e o nav-v2.
 */
export const NavV2Context = createContext(true);

export function useNavV2Ativa(): boolean {
  return useContext(NavV2Context);
}
