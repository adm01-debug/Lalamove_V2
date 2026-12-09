-- ============================================================================
-- job_queue: permite leitura por manager (etapa 082 / achado A-043)
-- ----------------------------------------------------------------------------
-- A rota /job-queue exige papel `manager` (src/App.tsx:174), mas a unica policy
-- de SELECT em job_queue era "Admins view jobs" (20261122120200:164-165, so
-- `admin`). Manager abria a tela e recebia lista vazia com os cards zerados:
-- indistinguivel de "fila saudavel", justamente o que a tela existe para evitar.
--
-- Mesmo formato das demais policies de leitura do repo (has_role + app_role).
-- Escrita continua exclusiva de service_role e admin.
-- ============================================================================

DROP POLICY IF EXISTS "Managers and admins view jobs" ON public.job_queue;
CREATE POLICY "Managers and admins view jobs" ON public.job_queue
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'manager'::public.app_role));

GRANT SELECT ON public.job_queue TO authenticated;
