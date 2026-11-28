-- Etapa 40 (M-002): a fila de aprovação de reset de senha não tinha produtor.
--
-- A policy de INSERT de `password_reset_requests` exige sessão
-- (20260315151153:26-32, `TO authenticated` com `user_email = auth.uid()`), mas
-- o fluxo "esqueci minha senha" é pré-login. A edge nova
-- `password-reset-request` grava com service_role; para decidir se cria a linha
-- sem varrer `auth.users` inteiro (auth.admin.listUsers pagina de 50 em 50 e
-- ficaria errado em qualquer base maior), ela usa a função abaixo.
--
-- Devolve só um booleano: não expõe e-mail, id nem papel.
CREATE OR REPLACE FUNCTION public.email_has_account(p_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE lower(u.email) = lower(trim(p_email))
  );
$$;

REVOKE EXECUTE ON FUNCTION public.email_has_account(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_has_account(text) TO service_role;

COMMENT ON FUNCTION public.email_has_account(text) IS
  'Diz se o e-mail tem conta, para a edge password-reset-request decidir se cria pedido de reset. Restrita a service_role.';
