-- ============================================================================
-- DT-12 (item 719) — Webhooks de status de job
-- ----------------------------------------------------------------------------
-- ANTES: mark_job_completed/mark_job_failed (20261122120200:114-140) so
-- alteravam a tabela. Quem disparou um job assincrono nao tinha como saber que
-- ele terminou: a conclusao e o erro so apareciam abrindo a tela da Fila de
-- Jobs (src/pages/JobQueuePage.tsx). Falha de job (webhook Lalamove, sync,
-- POD) ficava silenciosa para o operador e para qualquer sistema externo.
--
-- DEPOIS: todo job que sai de PROCESSING para COMPLETED/FAILED gera uma linha
-- em `alerts` (tipo OPERATOR_ATTENTION), que e o mecanismo que a tela de
-- Alertas e `claim_alert_notification` ja usam; e o webhook externo e
-- entregue por `entregar_webhook_status_job()`, em duas etapas:
--   1. `webhook_url` no `metadata` do job (quem enfileirou escolheu o destino);
--   2. senao, `alert_configurations.n8n_webhook_url` do alerta OPERATOR_ATTENTION
--      habilitado — reaproveita o destino que a tela de Configuracoes de Alertas
--      ja preenche, em vez de criar um segundo lugar para configurar.
--
-- Nao reescreve mark_job_completed/mark_job_failed: o trigger AFTER UPDATE
-- enxerga o status final, inclusive o FAILED que o dispatcher grava direto no
-- job travado (20261231140000), e nao mexe no RETURNS boolean das RPCs que o
-- job-worker chama.
--
-- Seguranca da URL: `webhook_url` so pode vir de job cujo `created_by` e
-- nulo (edge/service_role) ou e admin — o job-worker processa payload de
-- qualquer solicitante e nao pode virar SSRF para um destino arbitrario. Se a
-- URL for recusada, cai no destino de alert_configurations.
--
-- Aplicar em producao: supabase/migrations (workflow apply-migrations.yml).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Entrega do POST. Trigger function: o Postgres nao deixa chama-la fora de
--    um trigger, entao nao ha superficie REST (mesmo padrao de
--    notify_webhook_security_event).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.entregar_webhook_status_job()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_url       text;
  v_chave     text;
  v_origem    text;
  v_permitido boolean;
  v_corpo     jsonb;
BEGIN
  v_url := NULLIF(btrim(COALESCE(NEW.metadata ->> 'webhook_url', '')), '');

  IF v_url IS NOT NULL THEN
    v_permitido := NEW.created_by IS NULL
      OR public.has_role(NEW.created_by, 'admin'::public.app_role);

    -- Destino e escolhido pelo solicitante: fora do admin, so http(s) publico.
    IF v_permitido
       AND (v_url !~* '^https?://'
            OR v_url ~* '^https?://(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.)')
    THEN
      v_permitido := false;
    END IF;

    IF v_permitido THEN
      v_origem := 'job_metadata';
    ELSE
      RAISE WARNING
        'entregar_webhook_status_job: webhook_url do job % recusada (destino nao permitido para quem enfileirou); usando o destino de alert_configurations',
        NEW.id;
      v_url := NULL;
    END IF;
  END IF;

  IF v_url IS NULL THEN
    SELECT NULLIF(btrim(COALESCE(ac.n8n_webhook_url, '')), '')
      INTO v_url
      FROM public.alert_configurations ac
     WHERE ac.alert_type::text = 'OPERATOR_ATTENTION'
       AND ac.channel::text = 'n8n'
       AND ac.is_enabled
     LIMIT 1;
    IF v_url IS NOT NULL THEN
      v_origem := 'alert_configurations';
    END IF;
  END IF;

  -- Sem destino configurado: o alerta interno (passo 2) ja cobre o operador.
  IF v_url IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT decrypted_secret INTO v_chave
    FROM vault.decrypted_secrets WHERE name = 'dispatcher_key' LIMIT 1;

  v_corpo := jsonb_build_object(
    'event',          'job.status_changed',
    'jobId',          NEW.id,
    'type',           NEW.type,
    'status',         NEW.status,
    'attempts',       NEW.attempts,
    'maxAttempts',    NEW.max_attempts,
    'priority',       NEW.priority,
    'errorMessage',   NEW.error_message,
    -- payload do job pode conter telefone/documento: vai so o tamanho.
    'payloadTamanho', octet_length(NEW.payload::text),
    'finishedAt',     COALESCE(NEW.completed_at, NEW.updated_at)
  );

  PERFORM net.http_post(
    url := v_url,
    headers := jsonb_strip_nulls(jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Lalamove-Evento', 'job.status_changed',
      'X-Lalamove-Origem', v_origem,
      'Authorization', CASE WHEN v_chave IS NOT NULL THEN 'Bearer ' || v_chave END
    )),
    body := v_corpo,
    timeout_milliseconds := 10000
  );

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.entregar_webhook_status_job() IS
  'DT-12 (item 719): entrega HTTP do desfecho de job. Destino = job_queue.metadata.webhook_url (admin ou service_role) ou alert_configurations.n8n_webhook_url do alerta OPERATOR_ATTENTION.';

-- ----------------------------------------------------------------------------
-- 2. Alerta interno do desfecho. Trigger function: sem superficie REST.
-- ----------------------------------------------------------------------------
-- O valor novo do enum tem de estar commitado antes de ser usado numa funcao
-- que o dispara no mesmo arquivo (o harness carrega tudo num unico psql).
-- ALTER TYPE ... ADD VALUE roda aqui porque o Postgres 12+ aceita em bloco;
-- o CREATE OR REPLACE vem depois, no bloco seguinte.
DO $enum$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
                  WHERE t.typname = 'alert_type' AND e.enumlabel = 'OPERATOR_ATTENTION') THEN
    ALTER TYPE public.alert_type ADD VALUE 'OPERATOR_ATTENTION';
  END IF;
END $enum$;

CREATE OR REPLACE FUNCTION public.registrar_alerta_status_job()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_severidade text;
  v_contagem   integer;
BEGIN
  IF NEW.status = 'COMPLETED' THEN
    -- Conclusao nao exige acao do operador: so o webhook externo recebe.
    RETURN NEW;
  END IF;

  -- public.alerts.severity e text no banco de producao, apesar do tipo
  -- alert_severity existir no schema: usar text evita depender do enum nas
  -- demais bases e nao muda o valor gravado.
  IF NEW.attempts >= NEW.max_attempts THEN
    v_severidade := 'WARNING';
  ELSE
    v_severidade := 'INFO';
  END IF;

  -- Um alerta por job: a retentativa seguinte reaproveita a mesma linha em vez
  -- de encher a tela a cada tentativa. Alerts e append-only (sem unique), entao
  -- procura antes de inserir.
  SELECT count(*) INTO v_contagem
    FROM public.alerts a
   WHERE a.type = 'OPERATOR_ATTENTION'::public.alert_type
     AND a.metadata ->> 'subtype' = 'JOB_STATUS_FAILED'
     AND a.metadata ->> 'job_id' = NEW.id::text;

  IF v_contagem = 0 THEN
    INSERT INTO public.alerts (type, severity, title, message, metadata)
    VALUES (
    'OPERATOR_ATTENTION',
    v_severidade,
    format('Job %s falhou (%s)', NEW.type, NEW.status),
    format(
      'Job %s terminou sem sucesso apos %s de %s tentativas. Causa: %s',
      NEW.id,
      NEW.attempts,
      NEW.max_attempts,
      COALESCE(NULLIF(btrim(NEW.error_message), ''), 'sem mensagem do worker')
    ),
    jsonb_build_object(
      'subtype',      'JOB_STATUS_FAILED',
      'job_id',       NEW.id,
      'job_type',     NEW.type,
      'attempts',     NEW.attempts,
      'max_attempts', NEW.max_attempts,
      'status',       NEW.status
    )
  );
  ELSE
  UPDATE public.alerts
     SET severity    = v_severidade,
         message     = format(
           'Job %s terminou sem sucesso apos %s de %s tentativas. Causa: %s',
           NEW.id, NEW.attempts, NEW.max_attempts,
           COALESCE(NULLIF(btrim(NEW.error_message), ''), 'sem mensagem do worker')
         ),
         metadata    = metadata
                       || jsonb_build_object('attempts', NEW.attempts, 'status', NEW.status),
         is_read     = false,
         is_dismissed = false,
         created_at  = now()
   WHERE type = 'OPERATOR_ATTENTION'::public.alert_type
     AND metadata ->> 'subtype' = 'JOB_STATUS_FAILED'
     AND metadata ->> 'job_id' = NEW.id::text;
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.registrar_alerta_status_job() IS
  'DT-12 (item 719): cria/atualiza um alerta OPERATOR_ATTENTION por job que terminou em FAILED.';

-- ----------------------------------------------------------------------------
-- 3. Gatilhos. AFTER UPDATE OF status para nao disparar em mudanca de
--    tentativa/tentativa de retry (status PENDING -> PENDING).
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 4. Privilegios: trigger function nao e chamavel por REST, mas o default da
--    Supabase concede EXECUTE a anon; revogar mantem o padrao do repo (guard
--    check-migrations-least-privilege).
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.entregar_webhook_status_job() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_alerta_status_job() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.entregar_webhook_status_job() TO service_role;
GRANT EXECUTE ON FUNCTION public.registrar_alerta_status_job() TO service_role;