-- Etapa 095 / achado A-056
-- lalamove_rate_limits.usage_ratio era gravada em DUAS escalas:
--   lalamove-api      -> percentual 0-100
--   lalamove-gateway  -> fracao 0-1
-- A UI e o grafico assumem 0-100; a trigger de alerta assumia 0-1.
-- Escala unica a partir daqui: PERCENTUAL 0-100.
--   * gateway: passa a gravar percentual (mesmo deploy desta migration)
--   * trigger: limiar >= 95 e mensagem sem o "* 100"
--   * historico: linhas <= 1 multiplicadas por 100

-- 1) Normaliza o historico (linhas em fracao). Idempotente: apos o UPDATE
--    nenhuma linha fica <= 1, entao rodar de novo nao altera nada.
UPDATE public.lalamove_rate_limits
   SET usage_ratio = ROUND((usage_ratio * 100)::numeric, 2)
 WHERE usage_ratio IS NOT NULL
   AND usage_ratio > 0
   AND usage_ratio <= 1;

-- 2) Trigger de alerta na escala percentual
CREATE OR REPLACE FUNCTION public.notify_lalamove_quota_low()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_severity alert_severity;
  v_dedup_key text;
  v_should_send boolean;
  v_window_seconds int := 900; -- 15 min
  v_title text;
  v_message text;
BEGIN
  -- Only act when we have a remaining reading and it's low
  IF NEW.limit_remaining IS NULL OR NEW.limit_remaining > 10 THEN
    RETURN NEW;
  END IF;

  -- Severity: CRITICAL if <=3 or ratio >=95%, else WARNING
  IF NEW.limit_remaining <= 3 OR COALESCE(NEW.usage_ratio, 0) >= 95 THEN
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
  v_message := format(
    'Restam %s de %s chamadas (uso %.0f%%). Reset em %s.',
    NEW.limit_remaining,
    COALESCE(NEW.limit_total, 0),
    COALESCE(NEW.usage_ratio, 0),
    COALESCE(to_char(NEW.limit_reset_at, 'DD/MM HH24:MI:SS'), 'desconhecido')
  );

  INSERT INTO public.alerts (type, severity, title, message, metadata)
  VALUES (
    'INTEGRATION_FAILURE'::alert_type,
    v_severity,
    v_title,
    v_message,
    jsonb_build_object(
      'endpoint', NEW.endpoint,
      'method', NEW.method,
      'limit_remaining', NEW.limit_remaining,
      'limit_total', NEW.limit_total,
      'usage_ratio', NEW.usage_ratio
    )
  );

  RETURN NEW;
END;
$$;

COMMENT ON COLUMN public.lalamove_rate_limits.usage_ratio IS
  'Percentual de uso da cota (0-100). Escala unica desde 2026-11-29 (etapa 095).';
