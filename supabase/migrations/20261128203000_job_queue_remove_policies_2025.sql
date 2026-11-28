-- ============================================================================
-- job_queue: remove as 4 policies permissivas de dezembro/2025 (M-004)
-- ----------------------------------------------------------------------------
-- Sao duas falhas que, somadas, deixam qualquer usuario logado ler a fila
-- inteira e enfileirar jobs — inclusive dos tipos que disparam WhatsApp, e-mail
-- e Slack reais:
--
-- 1) "Admin can view all jobs" (20251226000003:399-401)
--    FOR SELECT USING (auth.role() = 'authenticated') — o nome diz "admin", o
--    predicado libera TODO autenticado. RLS combina policies com OR, entao a
--    correta "Admins view jobs" (has_role admin, 20261122120200:164-166) nao
--    restringia nada.
-- 2) "Admins can create jobs" (20251226010000:390-394)
--    WITH CHECK baseado em auth.users.raw_user_meta_data->>'role', que e o
--    metadado que o proprio usuario envia no signUp/updateUser. Bastava mandar
--    {"role":"admin"} no cadastro para enfileirar jobs.
--
-- As outras duas ("Users can view their own jobs" 20251226010000:383-388 e
-- "Service role can manage jobs" 20251226000003:404-406) tambem soem ficar:
-- a primeira repete a falha (2) no proprio predicado e a segunda e substituida
-- por "Service role full access" (20261122120200:163), que ja cobre service_role.
--
-- Nenhum INSERT/UPDATE legitimo depende delas: add_job() e SECURITY DEFINER e
-- teve EXECUTE revogado de PUBLIC/anon/authenticated (20261122120200:169), e as
-- edges usam service_role. Em producao as 20251226000003/20251226010000 estao no
-- ledger SEM terem sido aplicadas (docs/MIGRATION_RECONCILIATION_2026-11.md), e
-- job_queue foi recriada em 21/11 — por isso o DROP IF EXISTS: em producao e no-op.
-- ============================================================================

DROP POLICY IF EXISTS "Admin can view all jobs"      ON public.job_queue;
DROP POLICY IF EXISTS "Users can view their own jobs" ON public.job_queue;
DROP POLICY IF EXISTS "Admins can create jobs"        ON public.job_queue;
DROP POLICY IF EXISTS "Service role can manage jobs"  ON public.job_queue;

-- Reafirma as duas corretas (idempotente) para que o estado final nao dependa
-- de qual arquivo rodou antes num banco montado do zero.
ALTER TABLE public.job_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access" ON public.job_queue;
CREATE POLICY "Service role full access" ON public.job_queue FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admins view jobs" ON public.job_queue;
CREATE POLICY "Admins view jobs" ON public.job_queue FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));
