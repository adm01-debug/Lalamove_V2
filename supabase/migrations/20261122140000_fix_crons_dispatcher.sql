-- ============================================================================
-- 20261122140000_fix_crons_dispatcher.sql
-- ----------------------------------------------------------------------------
-- Dois bugs de producao descobertos em auditoria em 2026-11-21:
--
-- 1) CRONS: os jobs pg_cron `escalate-unacknowledged-alerts` e
--    `lalamove_uapi_token_refresh_hourly` enviavam a chave anon JWT *legacy*
--    no header. O Supabase desativou legacy API keys em 2026-11-20, logo 100%
--    das chamadas voltavam 401 ("Legacy API keys are disabled") — verificado em
--    net._http_response (78/78 respostas 401 entre 12:40 e 18:35). O cron
--    reportava status "succeeded" porque net.http_post apenas enfileira; o erro
--    so aparece em net._http_response.
--    Fix: repontar os dois crons para a publishable key (sb_publishable_*).
--
-- 2) FILA: `geo_emit_event()` enfileirava notificacoes via add_job() mas NAO
--    existia nenhum dispatcher de job_queue em producao — a fila nunca drenava
--    e nenhuma notificacao geo (DRIVER_APPROACHING_*, DRIVER_ARRIVED_*,
--    ETA_DELAY) chegava ao destino. A migration
--    20251226010001_configure_pg_cron.sql previa process_job_queue() mas nunca
--    foi aplicada.
--    Fix: process_job_queue() + cron a cada minuto. Inclui reaper para jobs
--    presos em PROCESSING (worker morreu/timeout).
--    O job-worker exige os headers `apikey` E `Authorization: Bearer` (ele
--    valida a presenca de Authorization), por isso os dois sao enviados.
--
-- Idempotente: cron.unschedule/search + CREATE OR REPLACE + cron.schedule
-- condicional. Nenhuma tabela e alterada.
-- ============================================================================

-- 1. Dispatcher da fila -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.process_job_queue(p_limit integer DEFAULT 10)
RETURNS TABLE(processed integer, requeued integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_job       RECORD;
  v_processed integer := 0;
  v_requeued  integer := 0;
  v_key       text := NULLIF(current_setting('app.settings.dispatcher_key', true), '');
BEGIN
  -- Reaper: jobs presos em PROCESSING (edge function crashou ou deu timeout)
  -- voltam para a fila, ou viram FAILED se ja esgotaram as tentativas.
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

  FOR v_job IN SELECT * FROM get_next_jobs(p_limit) LOOP
    IF NOT mark_job_processing(v_job.id) THEN
      CONTINUE;
    END IF;

    IF v_key IS NULL THEN
      RAISE WARNING
        'process_job_queue: app.settings.dispatcher_key nao configurada; job % ficou em PROCESSING',
        v_job.id;
      CONTINUE;
    END IF;

    PERFORM net.http_post(
      url := current_setting('app.settings.edge_function_url', true) || '/job-worker',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'apikey',        v_key,
        'Authorization', 'Bearer ' || v_key
      ),
      body := jsonb_build_object(
        'jobId',    v_job.id,
        'type',     v_job.type,
        'payload',  v_job.payload,
        'metadata', v_job.metadata
      ),
      timeout_milliseconds := 25000
    );

    v_processed := v_processed + 1;
  END LOOP;

  RETURN QUERY SELECT v_processed, v_requeued;
END;
$fn$;

COMMENT ON FUNCTION public.process_job_queue(integer) IS
  'Drena job_queue para a edge function job-worker via pg_net. Requer app.settings.edge_function_url e app.settings.dispatcher_key.';

-- 2. Cron do dispatcher (a cada minuto) --------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-job-queue') THEN
    PERFORM cron.schedule('process-job-queue', '* * * * *',
      'select public.process_job_queue(10);');
  END IF;
END $$;

-- 3. Repontar os crons que usavam a chave legacy -----------------------------
-- A chave e lida de app.settings.dispatcher_key (mesma variavel do dispatcher),
-- evitando chumbar segredo no repositorio.
DO $$
DECLARE
  v_key text := NULLIF(current_setting('app.settings.dispatcher_key', true), '');
  v_url text := current_setting('app.settings.edge_function_url', true);
BEGIN
  IF v_key IS NULL OR v_url IS NULL THEN
    RAISE WARNING
      'fix_crons_dispatcher: app.settings.dispatcher_key/edge_function_url ausentes; crons legacy NAO repontados (seguem 401)';
    RETURN;
  END IF;

  PERFORM cron.unschedule('escalate-unacknowledged-alerts')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'escalate-unacknowledged-alerts');

  PERFORM cron.schedule('escalate-unacknowledged-alerts', '*/5 * * * *', format(
    $cron$select net.http_post(
      url:=%L,
      headers:=%L::jsonb,
      body:=concat('{"time": "', now(), '"}')::jsonb
    ) as request_id;$cron$,
    v_url || '/escalate-alerts',
    jsonb_build_object('Content-Type','application/json','apikey',v_key)::text
  ));

  PERFORM cron.unschedule('lalamove_uapi_token_refresh_hourly')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'lalamove_uapi_token_refresh_hourly');

  PERFORM cron.schedule('lalamove_uapi_token_refresh_hourly', '17 * * * *', format(
    $cron$select net.http_post(
      url:=%L,
      headers:=%L::jsonb,
      body:=concat('{"time": "', now(), '"}')::jsonb
    ) as request_id;$cron$,
    v_url || '/lalamove-token-refresh',
    jsonb_build_object('Content-Type','application/json','apikey',v_key)::text
  ));
END $$;

-- 4. Corrigir mojibake deixado pela 20261122130100_geo_foundation -----------
-- U+FFFD real no banco (ex.: "Or<FFFD>amento de mapas"). chr() mantem o SQL
-- 100% ASCII, imune a problema de encoding do cliente.
UPDATE public.alert_configurations
   SET message_template = 'Ol' || chr(225) ||
         ' {{pickup_contact_name}}, o motorista {{driver_name}} ({{driver_plate}}) chega em ~{{eta_min}} min para retirar o pedido {{order_ref}}. Acompanhe: {{share_link}}',
       updated_at = now()
 WHERE alert_type = 'DRIVER_APPROACHING_PICKUP'
   AND position(chr(65533) in message_template) > 0;

UPDATE public.alert_configurations
   SET message_template = 'Ol' || chr(225) ||
         ' {{delivery_contact_name}}, o motorista {{driver_name}} ({{driver_plate}}) chega em ~{{eta_min}} min com o pedido {{order_ref}}. Acompanhe: {{share_link}}',
       updated_at = now()
 WHERE alert_type = 'DRIVER_APPROACHING_DELIVERY'
   AND position(chr(65533) in message_template) > 0;

UPDATE public.alert_configurations
   SET message_template = 'O pedido {{order_ref}} deve atrasar: previs' || chr(227) ||
         'o de chegada em {{eta_min}} min (agendado {{scheduled_at}}).',
       updated_at = now()
 WHERE alert_type = 'ETA_DELAY'
   AND position(chr(65533) in message_template) > 0;

UPDATE public.alert_configurations
   SET name = 'Or' || chr(231) || 'amento de mapas',
       message_template = 'Uso do provedor {{provider}} atingiu {{pct}}% do or' || chr(231) ||
         'amento mensal (US$ {{spent}} de {{limit}}).',
       updated_at = now()
 WHERE alert_type = 'GEO_BUDGET_WARNING'
   AND (position(chr(65533) in name) > 0 OR position(chr(65533) in message_template) > 0);