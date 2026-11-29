-- Etapa 096 (M-017): a auditoria de MFA nunca gravou nada.
-- `mfa_sessions` em producao tem (id, user_id, factor_id NOT NULL, verified,
-- verified_at, expires_at NOT NULL, ip_address, user_agent, created_at) mas
-- `log_mfa_session()` foi escrita para outro contrato: grava `aal_level`, que
-- nao existe (42703), e nao informa `factor_id` nem `expires_at`, ambos NOT
-- NULL sem default (23502). Nenhum trigger chama a funcao.
-- Aqui a tabela fica tolerante ao que a funcao pode nao saber (coluna nova
-- anulavel, factor_id anulavel, expires_at com default) e a funcao e recriada
-- no shape real, pegando o fator verificado do proprio usuario.

ALTER TABLE public.mfa_sessions ADD COLUMN IF NOT EXISTS aal_level text;
ALTER TABLE public.mfa_sessions ALTER COLUMN factor_id DROP NOT NULL;
ALTER TABLE public.mfa_sessions ALTER COLUMN expires_at SET DEFAULT now() + interval '1 hour';

-- A funcao original foi criada como RETURNS TRIGGER (nunca esteve ligada a
-- nenhum trigger). Vira RETURNS void chamavel pela edge/hook, entao o tipo de
-- retorno precisa ser trocado com DROP + CREATE.
DROP FUNCTION IF EXISTS public.log_mfa_session();

CREATE FUNCTION public.log_mfa_session()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_factor_id text;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  -- amr e a lista de metodos (ex.: {password,mfa/totp}); o id do fator sai de
  -- auth.mfa_factors. Sem fator verificado a coluna fica nula de proposito.
  SELECT f.id INTO v_factor_id
  FROM auth.mfa_factors f
  WHERE f.user_id = v_user_id AND f.status = 'verified'
  ORDER BY f.created_at DESC
  LIMIT 1;

  INSERT INTO public.mfa_sessions (
    user_id, factor_id, verified, verified_at, expires_at, aal_level
  ) VALUES (
    v_user_id,
    v_factor_id,
    true,
    now(),
    now() + interval '1 hour',
    CASE WHEN v_factor_id IS NULL THEN 'aal1' ELSE 'aal2' END
  );
END;
$$;

-- A funcao e um registro de auditoria: nao aceita parametros e so grava o
-- proprio usuario (auth.uid()), entao o usuario autenticado pode chama-la
-- logo depois de concluir a verificacao (src/hooks/useMFA.ts).
GRANT EXECUTE ON FUNCTION public.log_mfa_session() TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_mfa_session() TO service_role;
