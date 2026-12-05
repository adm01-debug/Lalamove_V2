-- Etapa 096 (achado M-017): a auditoria de MFA nunca gravou nada.
--
-- Duas migrations criaram `public.mfa_sessions` com contratos diferentes:
--   20251231115949 — user_id, factor_id TEXT NOT NULL, verified, verified_at,
--                    expires_at NOT NULL, ip_address INET;
--   20260516112923 — CREATE TABLE IF NOT EXISTS com factor_id UUID, aal_level
--                    NOT NULL, sem verified/verified_at/expires_at.
-- Em producao a primeira rodou antes, entao o CREATE IF NOT EXISTS virou no-op,
-- MAS a funcao `log_mfa_session()` foi criada assim mesmo, escrita para o shape
-- novo. Resultado: toda execucao dela falha com 42703 (aal_level nao existe) e,
-- mesmo se a coluna existisse, com 23502 (falta factor_id e expires_at, ambos
-- NOT NULL). A tabela esta em zero linhas e o aviso "Nova Sessao MFA" do front
-- (useSecurityPushNotifications) nunca disparou porque depende desse INSERT.
--
-- Correcao aditiva: leva a tabela para o SUPERCONJUNTO dos dois contratos e
-- recria a funcao com o INSERT completo. Nao recria a tabela (ela esta publicada
-- no realtime) e nao mexe em is_aal2().
--
-- Chamador: a edge `mfa-session-log` (verify_jwt=true) loga a sessao com o IP
-- lido do header, logo depois de o usuario confirmar o codigo TOTP. Nao ha
-- trigger: a verificacao acontece no Auth do Supabase, fora do alcance de um
-- trigger desta tabela.
--
-- Reverter: DROP FUNCTION public.log_mfa_session(); ALTER TABLE public.mfa_sessions
--   DROP COLUMN aal_level, DROP COLUMN verified, DROP COLUMN verified_at,
--   DROP COLUMN expires_at; ALTER TABLE public.mfa_sessions ALTER COLUMN factor_id SET NOT NULL;
-- (perde o historico de auditoria registrado; nao ha dado a recuperar hoje.)

-- 1) Coluna que a funcao ja tentava gravar.
ALTER TABLE public.mfa_sessions ADD COLUMN IF NOT EXISTS aal_level TEXT;

-- 2) Colunas do contrato de 20251231 que sumiram do codigo do consumidor mas
--    continuam existindo em producao — ficam explicitas para quem ler o schema.
ALTER TABLE public.mfa_sessions ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT false;
ALTER TABLE public.mfa_sessions ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.mfa_sessions ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE;

-- 3) factor_id nao sai de `auth.jwt() -> 'amr'` (amr e a lista de metodos, nao o
--    id do fator) e a edge nao tem como adivinhar qual fator foi usado: a
--    coluna passa a aceitar nulo explicitamente, em vez de fingir um valor.
ALTER TABLE public.mfa_sessions ALTER COLUMN factor_id DROP NOT NULL;

-- 4) Sessao de MFA expira em 1h quando quem grava nao informa a validade; sem
--    esse default toda chamada sem expires_at morreria em 23502.
ALTER TABLE public.mfa_sessions ALTER COLUMN expires_at SET DEFAULT (now() + interval '1 hour');

-- 5) ip_address: o consumidor e a edge gravam texto. A coluna e INET em
--    producao e INET aceita texto IP valido — manter o tipo preserva o que
--    ja existe e permite `<<`/bloqueio por faixa. Nada a alterar.

-- 6) A funcao: mesma assinatura (RETURNS TRIGGER) para nao quebrar os
--    GRANT/REVOKE existentes (20260516112942, 20260711184027, 20260712203139).
--    Agora informa tudo que e NOT NULL e usa o aal real do JWT.
CREATE OR REPLACE FUNCTION public.log_mfa_session()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
BEGIN
  -- Sem usuario autenticado nao ha sessao a auditar. Antes, user_id ia NULL e
  -- o INSERT morreria em 23502: melhor nao gravar do que gravar linha orfa.
  IF v_user_id IS NULL THEN
    RAISE WARNING 'log_mfa_session: chamada sem usuario autenticado, nada gravado';
    RETURN COALESCE(NEW, NULL);
  END IF;

  INSERT INTO public.mfa_sessions (
    user_id,
    factor_id,
    aal_level,
    verified,
    verified_at,
    expires_at,
    ip_address,
    user_agent
  )
  VALUES (
    v_user_id,
    NULL,
    COALESCE(auth.jwt() ->> 'aal', 'aal1'),
    TRUE,
    now(),
    now() + interval '1 hour',
    NULL,
    NULL
  );

  RETURN COALESCE(NEW, NULL);
END;
$$;

COMMENT ON FUNCTION public.log_mfa_session() IS
  'Etapa 096: grava a sessao MFA do usuario do JWT. Nao inserir IP/user-agent aqui '
  '(o trigger nao ve o header); a edge mfa-session-log completa os campos depois do INSERT.';

-- 7) A tabela publicada no realtime precisa da REPLICA IDENTITY para o filtro
--    `user_id=eq.` funcionar em UPDATE/DELETE; em INSERT o Supabase ja entrega a
--    linha inteira, entao e no-op barato.
ALTER TABLE public.mfa_sessions REPLICA IDENTITY FULL;

-- 8) Garantia: nenhum chamador anonimo. A edge usa service_role; o trigger
--    eventual rodaria como o dono da tabela.
REVOKE EXECUTE ON FUNCTION public.log_mfa_session() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.log_mfa_session() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_mfa_session() TO service_role;