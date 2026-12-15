-- O aviso ao grupo de trabalho do Zapp (notify_zapp_group + zapp_group_jids,
-- migration 20261231100000) entrou no despacho mas ficou de fora do predicado de
-- escalonamento: get_pending_escalations so considera whatsapp, email, slack,
-- bitrix24, n8n e fallback. Consequencia medida: configuracao ligada SO em grupo
-- do Zapp nunca escala — o cron escalate-unacknowledged-alerts nao devolve o
-- alerta, ninguem e avisado de novo e o alerta morre sem escalar.
--
-- Idempotente: CREATE OR REPLACE da mesma assinatura de 20261221090000. As
-- permissoes da funcao (REVOKE de PUBLIC/anon/authenticated em 20261228130000)
-- sao preservadas por CREATE OR REPLACE. notify_bitrix24_task continua no
-- predicado: o canal nao foi removido e ainda despacha por WhatsApp.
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
      (c.notify_whatsapp        AND COALESCE(array_length(c.whatsapp_numbers, 1), 0) > 0)
      OR (c.notify_email        AND COALESCE(array_length(c.email_addresses, 1), 0) > 0)
      OR (c.notify_slack        AND COALESCE(array_length(c.slack_channels, 1), 0) > 0)
      OR (c.notify_zapp_group   AND COALESCE(array_length(c.zapp_group_jids, 1), 0) > 0)
      OR (c.notify_bitrix24_task AND COALESCE(array_length(c.bitrix24_user_ids, 1), 0) > 0)
      OR (c.notify_n8n_webhook  AND c.n8n_webhook_url IS NOT NULL)
      OR (COALESCE(array_length(c.fallback_recipients, 1), 0) > 0)
    );
$function$;

COMMENT ON FUNCTION public.get_pending_escalations() IS
  'P-15/PE-7: so devolve alertas das ultimas 24h com configuracao ligada E destinatario (notify_* + lista nao vazia). 20261231110000: inclui o canal de grupo do Zapp (notify_zapp_group/zapp_group_jids) no predicado de destinatario.';