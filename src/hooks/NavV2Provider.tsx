import type { ReactNode } from 'react';
import { useFeatureFlag } from '@/hooks/useFeatureFlags';
import { FLAG_NAV_V2 } from '@/lib/flags';
import { NavV2Context } from '@/hooks/navV2Contexto';

/**
 * Item 683: le `nav-v2` em `feature_flags`. Padrao LIGADO (opt-out): enquanto a
 * linha nao existe ou a leitura falha, ninguem perde o que ja usava. Desligar
 * a flag no banco volta a navegacao direta, sem transicao nem barra.
 */
export function NavV2Provider({ children }: { children: ReactNode }) {
  const { flag } = useFeatureFlag(FLAG_NAV_V2);
  const ativa = flag ? flag.is_enabled : true;
  return <NavV2Context.Provider value={ativa}>{children}</NavV2Context.Provider>;
}
