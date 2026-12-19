-- Etapa 042 (M-004): remove as policies permissivas de job_queue que as migrations
-- de 26/12/2025 criaram e que a de 22/11/2026 nunca dropou.
--
-- Em PRODUCAO o estado ja esta correto (pg_policies so tem "Admins view jobs" e
-- "Service role full access"); o vazamento existe em qualquer ambiente montado a
-- partir do repositorio. Drop por nome literal, conforme pg_policies.

DROP POLICY IF EXISTS "Admin can view all jobs" ON public.job_queue

DROP POLICY IF EXISTS "Users can view their own jobs" ON public.job_queue

DROP POLICY IF EXISTS "Admins can create jobs" ON public.job_queue

DROP POLICY IF EXISTS "Service role can manage jobs" ON public.job_queue

-- Reverte (nao usar em producao): recriar a partir de
-- 20251226000003_create_job_queue.sql:399,404 e
-- 20251226010000_create_job_queue_system.sql:383,390.
