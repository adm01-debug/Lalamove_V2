-- Etapa 39 (A-023/M-001): alertas de seguranca do webhook e de quota da Lalamove
-- ficavam presos na tabela `alerts`.
--
-- As duas funcoes de trigger gravavam o alerta e retornavam. Ninguem consumia
-- essas linhas: o unico leitor e `get_pending_escalations`, que exige
-- `escalation_enabled = true` e a config foi semeada desligada
-- (20261121193000:27). Resultado: uma assinatura HMAC invalida no webhook —
-- segredo dessincronizado ou tentativa de forjar pedido — e o esgotamento da
-- cota da API nao avisavam ninguem.
--
-- Agora cada alerta enfileira um job `notification` (o mesmo que
-- `geo_emit_event` faz em 20261122130100:372-383). A entrega continua passando
-- por `send-notification`, que respeita `alert_configurations`: sem canal ativo
-- o alerta nao sai, mas passa a ficar registrado no log de notificacao em vez
-- de sumir.
--
-- Reverter (nao ha migration inversa automatica): reaplicar o corpo das duas
-- funcoes como estavam em 20260723173506 e 20260723132258.

-- ── Webhook Lalamove: assinatura invalida / replay ──────────────────────────
CREATE OR REPLACE FUNCTION public.notify_webhook_security_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_severity alert_severity;
  v_dedup_key text;
  v_should_send boolean;
  v_title text;
  v_message text;
  v_subtype text;
  v_metadata jsonb;
  v_alert_id uuid;
BEGIN
  IF NEW.event_type NOT IN ('SIGNATURE_INVALID', 'REPLAY_REJECTED') THEN
    RETURN NEW;
  END IF;

  IF NEW.event_type = 'SIGNATURE_INVALID' THEN
    v_severity := 'CRITICAL';
    v_subtype := 'WEBHOOK_SIGNATURE_INVALID';
    v_title := 'Webhook Lalamove: assinatura HMAC inválida';
    v_message := format(
      'Rejeição HMAC detectada. Motivo: %s. Verifique se o LALAMOVE_API_SECRET está sincronizado com o provedor.',
      COALESCE(NEW.error_message, 'assinatura ausente ou incorreta')
    );
  ELSE
    v_severity := 'WARNING';
    v_subtype := 'WEBHOOK_REPLAY_REJECTED';
    v_title := 'Webhook Lalamove: replay rejeitado';
    v_message := format(
      'Payload fora da janela de tempo aceita. Motivo: %s. Pode indicar clock skew ou tentativa de replay.',
      COALESCE(NEW.error_message, 'timestamp inválido')
    );
  END IF;

  v_dedup_key := 'webhook_security:' || v_subtype;

  SELECT should_send
    INTO v_should_send
    FROM public.claim_alert_notification(v_dedup_key, 'INTEGRATION_FAILURE'::alert_type, 900);

  IF NOT COALESCE(v_should_send, false) THEN
    RETURN NEW;
  END IF;

  v_metadata := jsonb_build_object(
    'subtype', v_subtype,
    'webhook_event_id', NEW.id,
    'lalamove_order_id', NEW.lalamove_order_id,
    'received_at', NEW.received_at,
    'error_message', NEW.error_message
  );

  INSERT INTO public.alerts (type, severity, title, message, metadata)
  VALUES ('INTEGRATION_FAILURE'::alert_type, v_severity, v_title, v_message, v_metadata)
  RETURNING id INTO v_alert_id;

  -- Prioridade acima dos jobs geo (6, em 20261121194500): alerta de seguranca
  -- nao pode esperar o lote de rastreio drenar.
  PERFORM public.add_job(
    'notification',
    jsonb_build_object(
      'alert_id', v_alert_id,
      'type', 'INTEGRATION_FAILURE',
      'severity', v_severity::text,
      'title', v_title,
      'message', v_message,
      'metadata', v_metadata
    ),
    CASE WHEN v_severity = 'CRITICAL' THEN 9 ELSE 7 END,
    3,
    v_dedup_key,
    jsonb_build_object('source', 'security_trigger', 'alert_id', v_alert_id)
  );

  RETURN NEW;
END;
$$;

-- ── Quota da Lalamove baixa ─────────────────────────────────────────────────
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
  v_metadata jsonb;
  v_alert_id uuid;
BEGIN
  -- Only act when we have a remaining reading and it's low
  IF NEW.limit_remaining IS NULL OR NEW.limit_remaining > 10 THEN
    RETURN NEW;
  END IF;

  -- Severity: CRITICAL if <=3 or ratio >=0.95, else WARNING
  -- usage_ratio e gravado em escala 0-100 (lalamove-api/index.ts:66 e
  -- lalamove-gateway/index.ts:86 multiplicam por 100), nao 0-1.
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
    'Restam %s de %s chamadas (uso %s%%). Reset em %s.',
    NEW.limit_remaining,
    COALESCE(NEW.limit_total, 0),
    round(COALESCE(NEW.usage_ratio, 0)),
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
      'severity', v_severity::text,
      'title', v_title,
      'message', v_message,
      'metadata', v_metadata
    ),
    CASE WHEN v_severity = 'CRITICAL' THEN 9 ELSE 7 END,
    3,
    v_dedup_key,
    jsonb_build_object('source', 'security_trigger', 'alert_id', v_alert_id)
  );

  RETURN NEW;
END;
$$;

-- Os triggers ja apontam para estas funcoes; recriados aqui so por idempotencia.
DROP TRIGGER IF EXISTS trg_notify_webhook_security_event ON public.webhook_events;
CREATE TRIGGER trg_notify_webhook_security_event
AFTER INSERT ON public.webhook_events
FOR EACH ROW
EXECUTE FUNCTION public.notify_webhook_security_event();

DROP TRIGGER IF EXISTS trg_notify_lalamove_quota_low ON public.lalamove_rate_limits;
CREATE TRIGGER trg_notify_lalamove_quota_low
AFTER INSERT ON public.lalamove_rate_limits
FOR EACH ROW
EXECUTE FUNCTION public.notify_lalamove_quota_low();
