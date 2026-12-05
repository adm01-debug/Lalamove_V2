-- Hardening: remover grants de tabela/sequence do papel `anon` (defense-in-depth).
--
-- Contexto: por padrão o Supabase concede ALL em todas as tabelas de `public`
-- para `anon` e confia no RLS como camada de autorização. RLS está em 100% das
-- tabelas (0 policies permissivas para anon), então nenhum fluxo depende de
-- acesso direto de `anon` a tabelas — o fluxo pré-login (lockout/reset/MFA) usa
-- RPCs SECURITY DEFINER. Remover os grants elimina a superfície latente: se uma
-- tabela futura ficar sem RLS, `anon` não terá acesso implícito.
--
-- Preserva: EXECUTE de `anon` nas funções (check_login_lockout_v2,
-- record_failed_login_v2) — não são tocadas aqui. `authenticated` e
-- `service_role` permanecem intactos.
-- Idempotente e reversível (basta re-conceder).

-- 1) Tabelas e views existentes
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;

-- 2) Sequences existentes (anon não insere → não precisa de nextval/currval)
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon;

-- 3) Tabelas/sequences criadas no futuro por `postgres` não devem reconceder anon
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;

-- 4) Mesmo para objetos criados por `supabase_admin` (segundo dono nos defaults)
-- Só é possível alterar defaults de um papel se quem executa for membro dele.
-- Em bases onde a migration roda sem essa prerrogativa (ex.: reset local com o
-- usuário `postgres` sem membership), 42501 abortava a cadeia inteira; o passo
-- é então registrado como pendência em vez de interromper o reset.
DO $do$
BEGIN
  ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
  ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE WARNING 'Sem permissao para ajustar defaults de supabase_admin (42501); aplicado apenas para o papel atual.';
END $do$;
