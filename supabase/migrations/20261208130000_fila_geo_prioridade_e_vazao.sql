-- Etapa 219: o produtor geo (refresh_geo_jobs) enfileira 1 a 2 jobs por rastreio
-- ativo a cada 5 min com prioridade 6, e o dispatcher drena 10 jobs por minuto
-- em ordem de prioridade. Acima de algumas dezenas de entregas simultaneas a
-- fila enche de geo e as notificacoes (prioridade 3) passam fome: o aviso de
-- geofence so sai quando o lote geo esvazia.
--
-- Dois consertos independentes:
--   1. jobs geo descem para prioridade 2 — abaixo das notificacoes (3) e acima
--      do rebaixamento natural da fila. ETA atrasado alguns minutos nao custa
--      mensagem perdida; aviso de geofence perdido custa.
--   2. process_job_queue reserva vazao: o lote nunca e 100% de um tipo. Se so
--      restar geo na fila a reserva nao bloqueia nada (o `NOT EXISTS` libera).
--
-- O dispatcher sobe de 10 para 20 jobs por rodada: o produtor geo injeta ate
-- 2 jobs por rastreio ativo a cada 5 min, entao 30 rastreios ja saturavam 10/min.

-- 1) Prioridade dos jobs geo em producao e no produtor ----------------------
UPDATE public.job_queue
   SET priority = 2
 WHERE type IN ('eta_refresh', 'route_plan')
   AND status = 'PENDING'
   AND priority = 6;

-- Etapa 240: mesma causa do process_job_queue abaixo — a geracao anterior
-- desta funcao (so em producao) devolve outro conjunto de colunas e
-- CREATE OR REPLACE nao troca tipo de retorno.
DROP FUNCTION IF EXISTS public.refresh_geo_jobs();
CREATE OR REPLACE FUNCTION public.refresh_geo_jobs()
RETURNS TABLE(eta_jobs integer, route_jobs integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  r       RECORD;
  v_eta   integer := 0;
  v_route integer := 0;
  v_slot  text := to_char(now(), 'YYYYMMDDHH24') || lpad((extract(minute FROM now())::int / 5 * 5)::text, 2, '0');
BEGIN
  -- Etapa 219: prioridade 2 (abaixo das notificacoes, que sao 3).
  FOR r IN
    SELECT t.id
      FROM active_tracking t
     WHERE t.tracking_status = 'ACTIVE'
       AND t.current_latitude IS NOT NULL
       AND t.current_longitude IS NOT NULL
       AND t.last_updated > now() - interval '2 hours'
  LOOP
    IF add_job(
         p_type       => 'eta_refresh',
         p_payload    => jsonb_build_object('trackingId', r.id),
         p_priority   => 2,
         p_max_attempts => 2,
         p_dedup_key  => 'eta:' || r.id::text || ':' || v_slot
       ) IS NOT NULL THEN
      v_eta := v_eta + 1;
    END IF;
  END LOOP;

  FOR r IN
    SELECT t.id
      FROM active_tracking t
     WHERE t.tracking_status = 'ACTIVE'
       AND t.current_latitude IS NOT NULL
       AND t.current_longitude IS NOT NULL
       AND (
             t.expected_route IS NULL
          OR t.route_computed_at IS NULL
          OR t.route_computed_at < now() - interval '30 minutes'
          OR COALESCE(t.off_route_cycles, 0) >= 2
           )
       AND (t.route_computed_at IS NULL OR t.route_computed_at < now() - interval '5 minutes')
  LOOP
    IF add_job(
         p_type       => 'route_plan',
         p_payload    => jsonb_build_object('trackingId', r.id),
         p_priority   => 2,
         p_max_attempts => 2,
         p_dedup_key  => 'route:' || r.id::text || ':' || v_slot
       ) IS NOT NULL THEN
      v_route := v_route + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_eta, v_route;
END;
$function$;

-- 2) Vazao reservada por tipo no dispatcher --------------------------------
-- Etapa 240: a cadeia do zero abortava aqui com 42P13. Uma geracao anterior
-- desta funcao (nao versionada neste repo, so em producao) devolve quatro
-- colunas — processed/succeeded/failed/skipped — e CREATE OR REPLACE nao
-- consegue trocar o tipo de retorno. Sem o DROP, o banco novo nunca chega ao
-- fim da cadeia. IF EXISTS mantem o arquivo aplicavel onde ele ja rodou.
DROP FUNCTION IF EXISTS public.process_job_queue(integer);
CREATE OR REPLACE FUNCTION public.process_job_queue(p_limit integer DEFAULT 10)
RETURNS TABLE(processed integer, requeued integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_job       RECORD;
  v_processed integer := 0;
  v_requeued  integer := 0;
  v_failed    integer := 0;
  v_skipped   integer := 0;
  v_tipo      text;
  v_tipos     integer;
  v_reserva   integer;
  v_key       text;
  v_start     TIMESTAMPTZ := clock_timestamp();
  v_url       text := 'https://iecgydonctmabiijadsf.supabase.co/functions/v1';
BEGIN
  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'dispatcher_key' LIMIT 1;

  WITH stale AS (
    UPDATE job_queue
       SET status = CASE WHEN attempts >= max_attempts THEN 'FAILED' ELSE 'PENDING' END,
           next_retry_at = now(),
           error_message = COALESCE(error_message,
             'Requeued by process_job_queue: stuck in PROCESSING > 10 min'),
           completed_at = CASE WHEN attempts >= max_attempts THEN now() ELSE completed_at END,
           updated_at = now()
     WHERE status = 'PROCESSING'
       AND started_at < now() - interval '10 minutes'
    RETURNING 1
  )
  SELECT count(*) INTO v_requeued FROM stale;

  -- Etapa 219: fila de um so tipo, entao a fila inteira dele (nada a reservar).
  SELECT count(DISTINCT type) INTO v_tipos
    FROM job_queue
   WHERE status = 'PENDING'
     AND (next_retry_at IS NULL OR next_retry_at <= now());

  FOR v_tipo IN SELECT DISTINCT type FROM get_next_jobs(p_limit) LOOP
    v_reserva := CASE WHEN COALESCE(v_tipos, 1) > 1 THEN GREATEST(p_limit / 4, 1) ELSE p_limit END;

    FOR v_job IN SELECT * FROM get_next_jobs(v_reserva, ARRAY[v_tipo]) LOOP
      IF NOT mark_job_processing(v_job.id) THEN
        v_skipped := v_skipped + 1;
        CONTINUE;
      END IF;

      IF v_key IS NULL THEN
        v_failed := v_failed + 1;
        RAISE WARNING 'process_job_queue: vault.dispatcher_key ausente; job % ficou em PROCESSING', v_job.id;
        CONTINUE;
      END IF;

      PERFORM net.http_post(
        url := v_url || '/job-worker',
        headers := jsonb_build_object(
          'Content-Type','application/json',
          'apikey', v_key,
          'Authorization','Bearer ' || v_key
        ),
        body := jsonb_build_object(
          'jobId',   v_job.id,
          'type',    v_job.type,
          'payload', v_job.payload,
          'metadata',v_job.metadata
        ),
        timeout_milliseconds := 25000
      );

      v_processed := v_processed + 1;
    END LOOP;
  END LOOP;

  INSERT INTO public.job_queue_processing_log
    (processed, succeeded, failed, skipped, duration_ms, metadata)
  VALUES (
    v_processed + v_skipped + v_failed,
    v_processed,
    v_failed,
    v_skipped,
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_start)::INTEGER,
    jsonb_build_object('requeued', v_requeued, 'limit', p_limit)
  );

  RETURN QUERY SELECT v_processed, v_requeued;
END;
$function$;

REVOKE ALL ON FUNCTION public.process_job_queue(integer) FROM PUBLIC, anon, authenticated;

-- 3) Dispatcher com mais vazao (produtor geo injeta ate 2 jobs por rastreio/5 min)
DO $d2$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-job-queue') THEN
    PERFORM cron.unschedule('process-job-queue');
  END IF;
  PERFORM cron.schedule('process-job-queue', '* * * * *',
    'select public.process_job_queue(20);');
END $d2$;