-- ============================================================================
-- C-banco §3.2 — funcoes que so existem no replay (banco recriado) nasciam
-- expostas e sem `search_path`.
--
-- `public.cleanup_old_system_logs()` (20251226000001_create_system_logs.sql:27)
-- e `public.get_current_user_role()` (20260828000002_dashboard_fixes.sql:37,
-- recriada em 20260828000003:30) declaravam SECURITY DEFINER sem revogar nada.
-- Em banco recriado pelas migrations elas ficam executaveis pela API publica.
-- `get_current_user_role` ate tem `SET search_path`, so faltava o REVOKE;
-- `cleanup_old_system_logs` nao tem nem um nem outro e e um DELETE em
-- `system_logs` — busca no repo e no `cron.job` de producao: nenhum chamador.
--
-- Em producao (conferido 17/12) nenhuma das duas existe — `pg_proc` em public
-- nao as encontra. Este arquivo existe para o replay ficar correto; e
-- idempotente e nao faz nada se as funcoes nao estiverem la.
-- ============================================================================
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'cleanup_old_system_logs'
  ) THEN
    ALTER FUNCTION public.cleanup_old_system_logs() SET search_path = public, pg_temp;
    -- Sem chamador no repo nem no cron: so o dono do banco e o cron precisam.
    REVOKE ALL ON FUNCTION public.cleanup_old_system_logs() FROM PUBLIC, anon, authenticated;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'get_current_user_role'
  ) THEN
    ALTER FUNCTION public.get_current_user_role() SET search_path = public, pg_temp;
    REVOKE ALL ON FUNCTION public.get_current_user_role() FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.get_current_user_role() TO authenticated, service_role;
  END IF;
END $$;

COMMIT;
