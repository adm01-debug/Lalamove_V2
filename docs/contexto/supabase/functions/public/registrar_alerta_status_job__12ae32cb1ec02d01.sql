CREATE OR REPLACE FUNCTION public.registrar_alerta_status_job()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
$function$
