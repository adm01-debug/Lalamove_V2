-- Achado (15/12, revisao do coordenador): grupo de trabalho do Zapp nao escala.
-- ----------------------------------------------------------------------------
-- A 20261229000000 trocou o canal bitrix24 por `notify_zapp_message`, mas a
-- 20261231200000 (posterior no nome) trazia `notify_zapp_group` + `zapp_group_jids`
-- E removia o `notify_zapp_message`. O resultado em producao ficou com um sem o
-- outro: mensagem direta no Zapp escala, grupo de trabalho nao.
--
-- O dono pediu que TODA mensagem aos colaboradores (contato e grupo) saia pelo
-- Zapp. A funcao precisa reconhecer os dois canais, nao trocar um pelo outro.
-- `send-notification` ja sabe despachar `@g.us` (index.ts:1007 — grupo nao passa
-- por normalizePhone nem por opt-out de telefone).
--
-- Idempotente: CREATE OR REPLACE da mesma assinatura; grants inalterados
-- (segue SECURITY DEFINER, executavel so por service_role).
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
      OR (c.notify_zapp_message AND COALESCE(array_length(c.zapp_recipients, 1), 0) > 0)
      OR (c.notify_zapp_group  AND COALESCE(array_length(c.zapp_group_jids, 1), 0) > 0)
      OR (c.notify_email      AND COALESCE(array_length(c.email_addresses, 1), 0) > 0)
      OR (c.notify_slack      AND COALESCE(array_length(c.slack_channels, 1), 0) > 0)
      OR (c.notify_n8n_webhook AND c.n8n_webhook_url IS NOT NULL)
      OR (COALESCE(array_length(c.fallback_recipients, 1), 0) > 0)
    );
$function$;

COMMENT ON FUNCTION public.get_pending_escalations() IS
  'P-15/PE-7: alertas das ultimas 24h com configuracao ligada E destinatario (notify_* + lista nao vazia). 20270105090000: reconhece Zapp direto (zapp_recipients) E grupo de trabalho (zapp_group_jids); bitrix24 removido.';

-- Least privilege: o REVOKE precisa citar a propria funcao e cobrir anon e
-- PUBLIC, senao o grant direto do default privilegios do Supabase deixa a
-- funcao SECURITY DEFINER chamavel pelo cliente anon.
REVOKE ALL ON FUNCTION public.get_pending_escalations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_pending_escalations() TO service_role;
