-- DT-07 e AI-1.6: dois ajustes de manutencao que dependiam de DDL.
--
-- Reconstrucao: em producao estao aplicados como a versao `20270109150000`
-- (carimbo futuro, sem arquivo no repo). Carimbado aqui com a data do dia,
-- porque o ts define a ordem de aplicacao. Tudo idempotente.
--
-- DT-07 — `cleanup_old_jobs` existia desde 2025 mas nenhuma migration a agendava:
--   a fila acumulava (3.876 linhas, 689 FAILED em 2026-12-17) e so crescia.
--
-- AI-1.6 — sem `device_id` na sessao, a edge `lalamove-uapi` gerava um
--   `device_id` novo a cada login (`index.ts:61-93`); para o portal Lalamove
--   cada acesso parecia aparelho diferente, o que dispara validacao extra.
--
-- Reverter:
--   SELECT cron.unschedule('cleanup-old-job-queue');
--   DROP INDEX IF EXISTS public.idx_uapi_sessions_device;
--   ALTER TABLE public.lalamove_uapi_sessions DROP COLUMN IF EXISTS device_id;

-- ---------------------------------------------------------------------------
-- DT-07: limpeza diaria da job_queue (03:20, depois da dos logs a 03:15)
-- ---------------------------------------------------------------------------
DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job j
     WHERE (regexp_match(j.command, E'\\$cmd\\$(.*?)\\$cmd\\$', 's'))[1] ILIKE '%cleanup_old_jobs%'
  ) THEN
    PERFORM cron.schedule(
      'cleanup-old-job-queue',
      '20 3 * * *',
      $cron$SELECT public.cleanup_old_jobs(30);$cron$
    );
  END IF;
END;
$do$;

-- ---------------------------------------------------------------------------
-- AI-1.6: identidade do aparelho na sessao do portal
-- ---------------------------------------------------------------------------
ALTER TABLE public.lalamove_uapi_sessions
  ADD COLUMN IF NOT EXISTS device_id text;

COMMENT ON COLUMN public.lalamove_uapi_sessions.device_id IS
  'AI-1.6: id do aparelho reaproveitado entre logins, para o portal Lalamove nao tratar cada login como aparelho novo.';

-- uma sessao por aparelho, para o proximo login reaproveitar em vez de abrir outra
CREATE UNIQUE INDEX IF NOT EXISTS idx_uapi_sessions_device
  ON public.lalamove_uapi_sessions (device_id)
  WHERE device_id IS NOT NULL;

-- A RPC passa a devolver o device_id, que e o que faz a edge persistir o mesmo
-- aparelho. Reconstruida de pg_get_functiondef em producao.
CREATE OR REPLACE FUNCTION public.get_active_uapi_token()
 RETURNS TABLE(access_token text, refresh_token text, user_fid text, token_age_hours numeric, needs_refresh boolean, device_id text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    s.access_token,
    s.refresh_token,
    s.user_fid,
    EXTRACT(EPOCH FROM (now() - s.token_obtained_at)) / 3600 AS token_age_hours,
    EXTRACT(EPOCH FROM (now() - s.token_obtained_at)) / 3600 > 20 AS needs_refresh,
    s.device_id
  FROM public.lalamove_uapi_sessions s
  WHERE s.is_active = true
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.get_active_uapi_token() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_uapi_token() TO service_role;
