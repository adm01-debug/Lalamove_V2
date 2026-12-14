-- Etapa 61 (auditoria de 05/12): job travado volta para PENDING sem incrementar
-- `attempts`, entao um job que sempre morre preso em PROCESSING e redisparado
-- para sempre — nunca chega a `max_attempts` e nunca vira FAILED.
--
-- O incremento passa a acontecer no proprio UPDATE do bloco `stale`; o status
-- usa `attempts + 1` porque, dentro do SET, `attempts` ainda e o valor antigo.
-- Fora isso o corpo e o mesmo de 20261208130000 (varredura, reserva de vazao,
-- net.http_post por job, log da rodada).
--
-- Recria a funcao inteira porque CREATE OR REPLACE nao troca tipo de retorno.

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
       SET attempts = attempts + 1,
           status = CASE WHEN attempts + 1 >= max_attempts THEN 'FAILED' ELSE 'PENDING' END,
           next_retry_at = now(),
           error_message = COALESCE(error_message,
             'Requeued by process_job_queue: stuck in PROCESSING > 10 min'),
           completed_at = CASE WHEN attempts + 1 >= max_attempts THEN now() ELSE completed_at END,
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
