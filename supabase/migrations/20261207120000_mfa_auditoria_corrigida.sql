-- Etapa 096 - trilha de auditoria de MFA nunca gravou nada.
--
-- Causa raiz (verificada em producao em 2026-12-06):
--   1. public.log_mfa_session() e RETURNS trigger e insere a coluna `aal_level`,
--      mas `mfa_sessions` NAO tem essa coluna (42703 em toda execucao).
--   2. Nenhum trigger aponta para a funcao (pg_trigger WHERE tgfoid = <oid>: 0 linhas),
--      entao ela nunca roda. Nao e RPC por ser RETURNS trigger.
--   3. `factor_id` e `expires_at` sao NOT NULL sem default e a funcao nao as informa.
-- Resultado: `mfa_sessions` com 0 linhas e o aviso "Nova Sessao MFA"
-- (src/hooks/useSecurityPushNotifications.ts, assina INSERT) jamais disparou.
--
-- Correcao: a tabela passa a aceitar o que a funcao grava, e a funcao vira
-- chamavel por RPC (antes era trigger orfao) para o front registrar a
-- verificacao depois que `supabase.auth.mfa.verify` conclui.

ALTER TABLE public.mfa_sessions
  ADD COLUMN IF NOT EXISTS aal_level text;

ALTER TABLE public.mfa_sessions
  ALTER COLUMN factor_id DROP NOT NULL;

ALTER TABLE public.mfa_sessions
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '1 hour');

-- Em producao a funcao e RETURNS trigger e CREATE OR REPLACE nao troca o tipo de
-- retorno (erro 42P13). O DROP e seguro: nao havia nenhum trigger usando a funcao
-- (pg_trigger WHERE tgfoid = <oid>: 0 linhas, conferido antes desta migration).
DROP FUNCTION IF EXISTS public.log_mfa_session();

CREATE FUNCTION public.log_mfa_session()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.mfa_sessions (user_id, aal_level, verified, verified_at, expires_at)
  VALUES (auth.uid(), auth.jwt() ->> 'aal', true, now(), now() + interval '1 hour');
END;
$function$;

REVOKE ALL ON FUNCTION public.log_mfa_session() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_mfa_session() TO authenticated, service_role;

COMMENT ON FUNCTION public.log_mfa_session() IS
  'Etapa 096: registra na auditoria uma verificacao de MFA concluida. Chamada pelo front apos supabase.auth.mfa.verify.';
