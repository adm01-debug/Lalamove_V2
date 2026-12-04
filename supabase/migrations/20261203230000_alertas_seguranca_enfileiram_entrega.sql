-- Etapa 039 -- alertas criticos de seguranca param em `alerts`.
--
-- Sintoma em producao (conferido antes desta migration):
--   select metadata->>'subtype', count(*) from alerts
--    where type = 'INTEGRATION_FAILURE' group by 1;
--   -> WEBHOOK_SIGNATURE_INVALID = 93 alertas
--      alerts_sent para esses ids = 0, escalated_at preenchido = 0
--
-- Causa: duas geracoes de pipeline convivem. A nova (geo_emit_event) chama
-- add_job('notification', ...) logo depois do INSERT em alerts. Os triggers de
-- seguranca ficaram na antiga: gravam em alerts e esperam que o escalonamento
-- entregue -- mas get_pending_escalations exige escalation_enabled = true, e o
-- seed deliberado da 20261121193000 deixou INTEGRATION_FAILURE com
-- escalation_enabled = false e sem destinatario. Ninguem e avisado.
--
-- Correcao: os dois triggers passam a enfileirar o job de entrega no mesmo
-- ramo em que gravam o alerta, copiando o padrao de geo_emit_event. Nada em
-- `alert_configurations` e alterado: o envio continua dependendo das linhas
-- com notify_<canal> e destinatarios que o operador preenche em
-- /alert-configurations. Sem canal configurado, a entrega nao sai e
-- `alerts_sent` registra o motivo ("Sem canal de notificacao ativo") em vez
-- de silencio.
--
-- Prioridade: get_next_jobs ordena por priority DESC e os jobs de geo entram
-- com priority 6. Notificacao de seguranca usa 9 (CRITICAL) ou 7 (WARNING)
-- para nao ficar atras do lote de geofencing.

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
  v_alert_id uuid;
  v_metadata jsonb;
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
    'webhook_security_notify:' || v_subtype || ':' || (extract(epoch from date_trunc('minute', now()))::bigint / 15)::text,
    jsonb_build_object('source', 'webhook_security_trigger')
  );

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.notify_webhook_security_event() IS
  'Grava o alerta de seguranca do webhook e enfileira o job de entrega (etapa 039).';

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
$$;

COMMENT ON FUNCTION public.notify_lalamove_quota_low() IS
  'Grava o alerta de quota da Lalamove e enfileira o job de entrega (etapa 039).';