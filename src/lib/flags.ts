import type { FeatureFlag } from '@/hooks/useFeatureFlags';

/**
 * Item 683: nomes das flags de navegacao versionada. A linha vive na tabela
 * `feature_flags` (lida por `useFeatureFlag`); o `padrao` de cada uma decide o
 * comportamento quando a linha ainda nao existe no banco.
 */
export const FLAG_NAV_V2 = 'nav-v2';

/**
 * Resolve uma flag pelo nome usando `padrao` quando a lista ainda nao carregou
 * ou nao tem a linha — nunca inventa um terceiro estado.
 */
export function flagAtiva(
  flags: readonly FeatureFlag[] | undefined,
  nome: string,
  padrao: boolean,
): boolean {
  const flag = flags?.find((f) => f.name === nome);
  return flag ? flag.is_enabled : padrao;
}
