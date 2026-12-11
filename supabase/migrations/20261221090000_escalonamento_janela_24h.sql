-- P-15 / PE-7: reaplica a versao com janela de 24h e exigencia de destinatario.
--
-- Drift medido em producao em 11/12/2026: o ledger de migrations registra a
-- versao 20261121193000 como aplicada, mas `pg_get_functiondef` de
-- get_pending_escalations() (887 bytes) nao tem `interval '24 hours'` nem o
-- filtro de canal com destinatario — a funcao ficou na versao anterior, escrita
-- por outro caminho (dashboard/SQL direto) depois da migration. Com isso o cron
-- `escalate-unacknowledged-alerts` (*/5) enfileira todo o backlog nao
-- reconhecido, e reenfileira sem fim os alertas sem destinatario.
--
-- Idempotente: CREATE OR REPLACE da mesma assinatura. Rodar de novo nao muda
-- nada e nao reescreve dados.
CREATE OR REPLACE FUNCTION public.get_pending_escalations()
 RETURNS TABLE(alert_id uuid, alert_type alert_type, severity alert_severity, title text, message text, order_id uuid, driver_id uuid, created_at timestamp with time zone, escalation_after_seconds integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT a.id, a.type, a.severity, a.title, a.message, a.order_id, a.driver_id, a.created_at,
         COALESCE(c.escalation_after_seconds, 900)
  FROM public.alerts a
  JOIN public.alert_configurations c
    ON c.alert_type = a.type AND c.is_enabled = true AND c.escalation_enabled = true
  WHERE a.acknowledged_at IS NULL
    AND a.escalated_at IS NULL
    AND a.is_dismissed = false
    AND a.severity IN ('CRITICAL','WARNING')
    AND a.created_at < now() - make_interval(secs => COALESCE(c.escalation_after_seconds, 900))
    -- Nao escalar backlog historico: sem este limite, habilitar uma configuracao
    -- enfileira todos os alertas antigos nao reconhecidos de uma so vez.
    AND a.created_at > now() - interval '24 hours'
    -- Escalar so quando houver para onde entregar (evita reenvio infinito de
    -- alertas que send-notification nao consegue despachar).
    AND (
      (c.notify_whatsapp      AND COALESCE(array_length(c.whatsapp_numbers, 1), 0) > 0)
      OR (c.notify_email      AND COALESCE(array_length(c.email_addresses, 1), 0) > 0)
      OR (c.notify_slack      AND COALESCE(array_length(c.slack_channels, 1), 0) > 0)
      OR (c.notify_bitrix24_task AND COALESCE(array_length(c.bitrix24_user_ids, 1), 0) > 0)
      OR (c.notify_n8n_webhook AND c.n8n_webhook_url IS NOT NULL)
      OR (COALESCE(array_length(c.fallback_recipients, 1), 0) > 0)
    );
$function$;

COMMENT ON FUNCTION public.get_pending_escalations() IS
  'P-15/PE-7: so devolve alertas das ultimas 24h com configuracao ligada E destinatario (notify_* + lista nao vazia). Reaplicada em 20261221090000 porque a producao estava na versao anterior.';