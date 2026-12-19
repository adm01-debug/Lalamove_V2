-- DT-12 (item 719): webhook de status de job.
-- Carregado por supabase/tests/run.sh depois de 01_functions.sql, que traz o
-- corpo real de entregar_webhook_status_job() e registrar_alerta_status_job()
-- (supabase/migrations/20261219140000_webhook_status_de_job.sql).
--
-- O harness nao instala a extensao pg_net nem o schema vault: aqui eles viram
-- sombra. `net.http_post` grava a chamada em public.http_post_log em vez de
-- sair para a rede, e vault.decrypted_secrets fica vazio (job sem chave, que e
-- o caso do POST sem Authorization).

\set ON_ERROR_STOP on

CREATE SCHEMA IF NOT EXISTS net;
CREATE SCHEMA IF NOT EXISTS vault;
CREATE TABLE IF NOT EXISTS vault.decrypted_secrets (name text, decrypted_secret text);
CREATE TABLE IF NOT EXISTS public.http_post_log (
  id bigserial PRIMARY KEY,
  url text,
  headers jsonb,
  body jsonb,
  em timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION net.http_post(
  url text,
  headers jsonb DEFAULT '{}'::jsonb,
  body jsonb DEFAULT '{}'::jsonb,
  timeout_milliseconds integer DEFAULT 5000
) RETURNS bigint LANGUAGE plpgsql AS $pgnet$
BEGIN
  INSERT INTO public.http_post_log (url, headers, body) VALUES (url, headers, body);
  RETURN 1;
END; $pgnet$;

-- alert_type do stub geo nao tem OPERATOR_ATTENTION (existe em producao).
DO $tipos$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
                  WHERE t.typname = 'alert_type' AND e.enumlabel = 'OPERATOR_ATTENTION') THEN
    ALTER TYPE public.alert_type ADD VALUE 'OPERATOR_ATTENTION';
  END IF;
END $tipos$;

-- Colunas de alerts que a tabela do stub geo nao declara (existem em producao).
ALTER TABLE public.alerts
  ADD COLUMN IF NOT EXISTS is_read boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_dismissed boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.alert_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type public.alert_type NOT NULL,
  channel text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  n8n_webhook_url text,
  UNIQUE (alert_type, channel)
);

-- Privilegios reais da migration (o run.sh tira o REVOKE do corpo carregado
-- porque os roles nao existem no harness; aqui eles existem).
REVOKE ALL ON FUNCTION public.entregar_webhook_status_job() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.registrar_alerta_status_job() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.entregar_webhook_status_job() FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_alerta_status_job() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.entregar_webhook_status_job() TO service_role;
GRANT EXECUTE ON FUNCTION public.registrar_alerta_status_job() TO service_role;

DO $body$
BEGIN
  -- 01_functions.sql (gerado pelo run.sh) traz o corpo real destas funcoes.
  IF to_regprocedure('public.entregar_webhook_status_job()') IS NULL
     OR to_regprocedure('public.registrar_alerta_status_job()') IS NULL THEN
    RAISE EXCEPTION 'FALHOU: as funcoes do trigger DT-12 nao foram carregadas pelo harness';
  END IF;
END $body$;

DROP TRIGGER IF EXISTS trg_job_queue_webhook_status ON public.job_queue;
CREATE TRIGGER trg_job_queue_webhook_status
  AFTER UPDATE OF status ON public.job_queue
  FOR EACH ROW
  WHEN (NEW.status IN ('COMPLETED', 'FAILED') AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.entregar_webhook_status_job();

DROP TRIGGER IF EXISTS trg_job_queue_alerta_status ON public.job_queue;
CREATE TRIGGER trg_job_queue_alerta_status
  AFTER UPDATE OF status ON public.job_queue
  FOR EACH ROW
  WHEN (NEW.status = 'FAILED' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.registrar_alerta_status_job();

DO $t$
DECLARE
  v_job uuid;
  v_url text;
  v_hdr jsonb;
  v_n   integer;
BEGIN
  -- Caso 1: job COMPLETED com metadata.webhook_url (criado pela edge, created_by null).
  INSERT INTO public.job_queue (type, payload, metadata, status, attempts, max_attempts)
  VALUES ('webhook', '{"url":"https://destino"}'::jsonb,
          '{"webhook_url":"https://hooks.exemplo.com/job"}'::jsonb, 'PROCESSING', 1, 3)
  RETURNING id INTO v_job;
  UPDATE public.job_queue SET status = 'COMPLETED', completed_at = now() WHERE id = v_job;

  SELECT count(*) INTO v_n FROM public.http_post_log;
  IF v_n <> 1 THEN RAISE EXCEPTION 'FALHOU: caso 1 entregou % posts (esperado 1)', v_n; END IF;
  SELECT url, headers INTO v_url, v_hdr FROM public.http_post_log ORDER BY id DESC LIMIT 1;
  IF v_url <> 'https://hooks.exemplo.com/job' THEN
    RAISE EXCEPTION 'FALHOU: caso 1 postou em %', v_url; END IF;
  IF v_hdr ->> 'X-Lalamove-Origem' <> 'job_metadata' THEN
    RAISE EXCEPTION 'FALHOU: caso 1 origem %, esperado job_metadata', v_hdr; END IF;
  IF (SELECT body ->> 'status' FROM public.http_post_log ORDER BY id DESC LIMIT 1) <> 'COMPLETED' THEN
    RAISE EXCEPTION 'FALHOU: caso 1 corpo sem status COMPLETED'; END IF;
  IF (SELECT count(*) FROM public.alerts WHERE metadata ->> 'job_id' = v_job::text) <> 0 THEN
    RAISE EXCEPTION 'FALHOU: caso 1 conclusao gerou alerta'; END IF;
  RAISE NOTICE 'ok: caso 1 - COMPLETED entrega o webhook do metadata e nao gera alerta';

  -- Caso 2: job FAILED sem webhook_url cai no destino de alert_configurations e cria alerta.
  TRUNCATE public.http_post_log;
  INSERT INTO public.alert_configurations (alert_type, channel, is_enabled, n8n_webhook_url)
  VALUES ('OPERATOR_ATTENTION', 'n8n', true, 'https://n8n.exemplo.com/webhook/jobs')
  ON CONFLICT (alert_type, channel) DO UPDATE
    SET is_enabled = true, n8n_webhook_url = EXCLUDED.n8n_webhook_url;

  INSERT INTO public.job_queue (type, payload, status, attempts, max_attempts)
  VALUES ('bitrix_sync', '{}'::jsonb, 'PROCESSING', 0, 2)
  RETURNING id INTO v_job;
  UPDATE public.job_queue SET status = 'FAILED', attempts = 2, error_message = 'timeout' WHERE id = v_job;

  SELECT url, headers INTO v_url, v_hdr FROM public.http_post_log ORDER BY id DESC LIMIT 1;
  IF v_url <> 'https://n8n.exemplo.com/webhook/jobs' THEN
    RAISE EXCEPTION 'FALHOU: caso 2 postou em %', v_url; END IF;
  IF v_hdr ->> 'X-Lalamove-Origem' <> 'alert_configurations' THEN
    RAISE EXCEPTION 'FALHOU: caso 2 origem %, esperado alert_configurations', v_hdr; END IF;
  IF (SELECT count(*) FROM public.alerts
       WHERE type = 'OPERATOR_ATTENTION'::public.alert_type
         AND severity = 'WARNING'
         AND metadata ->> 'job_id' = v_job::text) <> 1 THEN
    RAISE EXCEPTION 'FALHOU: caso 2 alerta WARNING do job nao foi criado'; END IF;
  RAISE NOTICE 'ok: caso 2 - FAILED usa o destino de alert_configurations e cria o alerta';

  -- Caso 3: nova falha do mesmo job reaproveita o alerta (nao duplica a tela).
  UPDATE public.job_queue SET status = 'PENDING' WHERE id = v_job;
  UPDATE public.job_queue SET status = 'FAILED', attempts = 2, error_message = 'de novo' WHERE id = v_job;
  IF (SELECT count(*) FROM public.alerts WHERE metadata ->> 'job_id' = v_job::text) <> 1 THEN
    RAISE EXCEPTION 'FALHOU: caso 3 duplicou o alerta do job'; END IF;
  IF (SELECT message FROM public.alerts WHERE metadata ->> 'job_id' = v_job::text) NOT LIKE '%de novo%' THEN
    RAISE EXCEPTION 'FALHOU: caso 3 alerta nao foi atualizado com a causa nova'; END IF;
  RAISE NOTICE 'ok: caso 3 - retentativa do mesmo job atualiza o alerta em vez de duplicar';

  -- Caso 4: URL privada recusada para job enfileirado por usuario comum.
  TRUNCATE public.http_post_log;
  INSERT INTO public.job_queue (type, payload, metadata, created_by, status)
  VALUES ('webhook', '{"url":"y"}'::jsonb,
          '{"webhook_url":"http://169.254.169.254/latest/meta-data"}'::jsonb,
          gen_random_uuid(), 'PROCESSING')
  RETURNING id INTO v_job;
  UPDATE public.job_queue SET status = 'COMPLETED', completed_at = now() WHERE id = v_job;
  SELECT url INTO v_url FROM public.http_post_log ORDER BY id DESC LIMIT 1;
  IF v_url <> 'https://n8n.exemplo.com/webhook/jobs' THEN
    RAISE EXCEPTION 'FALHOU: caso 4 SSRF nao bloqueado, postou em %', v_url; END IF;
  RAISE NOTICE 'ok: caso 4 - destino privado recusado para quem nao e admin';

  -- Caso 5: sem destino externo, nada e postado, mas o alerta interno permanece.
  TRUNCATE public.http_post_log;
  UPDATE public.alert_configurations SET is_enabled = false;
  INSERT INTO public.job_queue (type, payload, status, attempts, max_attempts)
  VALUES ('evaluation', '{}'::jsonb, 'PROCESSING', 0, 1)
  RETURNING id INTO v_job;
  UPDATE public.job_queue SET status = 'FAILED', attempts = 1, error_message = 'x' WHERE id = v_job;
  IF (SELECT count(*) FROM public.http_post_log) <> 0 THEN
    RAISE EXCEPTION 'FALHOU: caso 5 postou sem destino configurado'; END IF;
  IF (SELECT count(*) FROM public.alerts WHERE metadata ->> 'job_id' = v_job::text) <> 1 THEN
    RAISE EXCEPTION 'FALHOU: caso 5 alerta interno sumiu junto com o destino externo'; END IF;
  RAISE NOTICE 'ok: caso 5 - sem destino externo nao posta, o alerta interno continua';

  -- Caso 6: mudanca que nao e desfecho (PENDING -> PROCESSING) nao posta nada.
  TRUNCATE public.http_post_log;
  INSERT INTO public.job_queue (type, payload, status) VALUES ('email', '{}'::jsonb, 'PENDING')
  RETURNING id INTO v_job;
  UPDATE public.job_queue SET status = 'PROCESSING' WHERE id = v_job;
  IF (SELECT count(*) FROM public.http_post_log) <> 0 THEN
    RAISE EXCEPTION 'FALHOU: caso 6 postou em mudanca de status intermediaria'; END IF;
  RAISE NOTICE 'ok: caso 6 - so o desfecho (COMPLETED/FAILED) dispara webhook';

  -- Caso 7: privilegios - trigger function nao e chamavel pelo cliente.
  IF has_function_privilege('anon', 'public.entregar_webhook_status_job()', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: anon executa entregar_webhook_status_job';
  END IF;
  IF has_function_privilege('authenticated', 'public.registrar_alerta_status_job()', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: authenticated executa registrar_alerta_status_job';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.registrar_alerta_status_job()', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: service_role perdeu EXECUTE em registrar_alerta_status_job';
  END IF;
  RAISE NOTICE 'ok: caso 7 - EXECUTE so para service_role';
END
$t$;

\echo WEBHOOK_STATUS_JOB_OK