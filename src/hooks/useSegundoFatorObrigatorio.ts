import { useFeatureFlag } from '@/hooks/useFeatureFlags';
import { useMFA } from '@/hooks/useMFA';
import { FLAG_SEGUNDO_FATOR } from '@/lib/flags';

/**
 * Aviso de segundo fator: a chave `segundo-fator-obrigatorio` (migration
 * 20261231000600) nasce DESLIGADA e a producao, em 31/12/2026, tinha 8 contas e
 * nenhuma com fator verificado. Enquanto ela estiver desligada ninguem perde
 * leitura; quem ainda nao cadastrou ve o aviso e o caminho para `/mfa-enroll`.
 *
 * `aplicaSoAQuemTemPapel`: a exigencia vale para quem tem papel em `user_roles`
 * (sao essas contas que as regras de leitura protegem). Visitante sem papel nao
 * ve aviso.
 */
export function useSegundoFatorObrigatorio() {
  const { isEnabled: chaveLigada, isLoading: carregandoChave } = useFeatureFlag(
    FLAG_SEGUNDO_FATOR,
  );
  const { factors, loadingFactors, mfaCheckFailed } = useMFA();

  const cadastrado = (factors ?? []).some((f) => f.status === 'verified');
  const precisaCadastrar =
    !carregandoChave && !loadingFactors && !mfaCheckFailed && chaveLigada && !cadastrado;

  return {
    chaveLigada,
    carregando: carregandoChave || loadingFactors,
    cadastrado,
    precisaCadastrar,
    // Sem isso a tela diz "tudo certo" quando na verdade nao conseguiu medir.
    falhouAoMedir: mfaCheckFailed,
  };
}
