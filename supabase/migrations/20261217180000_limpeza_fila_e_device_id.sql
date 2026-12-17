-- DT-07 e AI-1.6: dois ajustes de manutencao que dependiam de DDL.
--
-- DT-07 — `cleanup_old_jobs` existe desde 2025 e o README do banco a descreve
--   como rotina diaria, mas nenhuma migration jamais a agendou: `cron.job` nao
--   tem chamada para ela. A fila ja acumula 3.766 linhas, 689 delas FAILED, e
--   so cresce — cada leitura de painel que ordena por `created_at` fica mais
--   lenta. Mesma janela e mesmo formato do `cleanup_observability_logs_daily`
--   (03:15), mas 30 dias como o proprio parametro define.
--
-- AI-1.6 — a coluna nao existe e por isso a edge `lalamove-uapi` gera um
--   `device_id` novo a cada login (`index.ts:61-93`): para o portal Lalamove
--   cada acesso parece um aparelho diferente, o que costuma disparar validacao
--   extra. Criar a coluna e persistir o id no proximo login da mesma sessao.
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

COMMENT ON TABLE public.geo_price_list IS
  'P-13: tabela de precos de referencia para geo-frete usada pelo motor de cotacao (geo_*).';

-- ---------------------------------------------------------------------------
-- AI-1.6 (cont.): a RPC que a edge usa para pegar o token precisa devolver o
-- device_id, senao a coluna fica morta. Mesma assinatura de retorno + 1 coluna
-- no fim (o chamador le por nome, nada quebra).
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_active_uapi_token();

CREATE FUNCTION public.get_active_uapi_token()
RETURNS TABLE(
  access_token text,
  refresh_token text,
  user_fid text,
  token_age_hours numeric,
  needs_refresh boolean,
  device_id text
)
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

REVOKE ALL ON FUNCTION public.get_active_uapi_token() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_uapi_token() TO service_role;
