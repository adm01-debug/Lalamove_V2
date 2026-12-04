CREATE OR REPLACE FUNCTION public.notify_lalamove_quota_low()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_severity alert_severity;
  v_dedup_key text;
  v_should_send boolean;
  v_window_seconds int := 900; -- 15 min
  v_title text;
  v_message text;
  v_alert_id uuid;
  v_metadata jsonb;
BEGIN
  -- Only act when we have a remaining reading and it's low
  IF NEW.limit_remaining IS NULL OR NEW.limit_remaining > 10 THEN
    RETURN NEW;
  END IF;

  -- Severity: CRITICAL if <=3 or ratio >=0.95, else WARNING
  IF NEW.limit_remaining <= 3 OR COALESCE(NEW.usage_ratio, 0) >= 0.95 THEN
    v_severity := 'CRITICAL';
  ELSE
    v_severity := 'WARNING';
  END IF;

  v_dedup_key := 'lalamove_quota_low:' || COALESCE(NEW.endpoint, 'unknown') || ':' || v_severity::text;

  SELECT should_send INTO v_should_send
  FROM public.claim_alert_notification(v_dedup_key, 'INTEGRATION_FAILURE'::alert_type, v_window_seconds);

  IF NOT COALESCE(v_should_send, false) THEN
    RETURN NEW;
  END IF;

  v_title := 'Quota Lalamove baixa: ' || COALESCE(NEW.endpoint, 'endpoint desconhecido');
  -- `usage_ratio` e numeric e `format()` nao aceita %.0f em numeric (o trigger
  -- original usava o mesmo format e quebrava com "unrecognized format() type
  -- specifier" sempre que a quota ficava baixa). ROUND + texto resolve.
  v_message := format(
    'Restam %s de %s chamadas (uso %s%%). Reset em %s.',
    NEW.limit_remaining,
    COALESCE(NEW.limit_total, 0),
    round(COALESCE(NEW.usage_ratio, 0) * 100)::text,
    COALESCE(to_char(NEW.limit_reset_at, 'DD/MM HH24:MI:SS'), 'desconhecido')
  );

  v_metadata := jsonb_build_object(
    'subtype', 'LALAMOVE_QUOTA_LOW',
    'endpoint', NEW.endpoint,
    'method', NEW.method,
    'limit_total', NEW.limit_total,
    'limit_remaining', NEW.limit_remaining,
    'usage_ratio', NEW.usage_ratio,
    'limit_reset_at', NEW.limit_reset_at,
    'request_id', NEW.request_id,
    'status', NEW.status
  );

  INSERT INTO public.alerts (type, severity, title, message, metadata)
  VALUES ('INTEGRATION_FAILURE'::alert_type, v_severity, v_title, v_message, v_metadata)
  RETURNING id INTO v_alert_id;

  PERFORM public.add_job(
    'notification',
    jsonb_build_object(
      'alert_id', v_alert_id,
      'type', 'INTEGRATION_FAILURE',
      'severity', v_severity,
      'title', v_title,
      'message', v_message,
      'metadata', v_metadata
    ),
    CASE WHEN v_severity = 'CRITICAL' THEN 9 ELSE 7 END,
    3,
    'lalamove_quota_notify:' || COALESCE(NEW.endpoint, 'unknown') || ':' || v_severity::text,
    jsonb_build_object('source', 'lalamove_quota_trigger')
  );

  RETURN NEW;
END;
$function$
