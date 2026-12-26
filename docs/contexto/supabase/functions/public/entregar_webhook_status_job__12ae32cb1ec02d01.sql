CREATE OR REPLACE FUNCTION public.entregar_webhook_status_job()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
$function$
