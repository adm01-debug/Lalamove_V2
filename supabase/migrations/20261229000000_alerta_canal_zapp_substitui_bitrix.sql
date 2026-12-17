-- Troca do canal Bitrix24 por Zapp Web na mensageria de alertas.
--
-- Diretiva do dono: toda mensagem aos colaboradores da Promo Brindes sai pelo
-- Zapp Web. O canal `bitrix24` criava *tarefa* (tasks.task.add) e dependia de
-- `bitrix24_user_ids` numericos — nao entregava mensagem. As colunas antigas
-- ficam intactas (historico de `alert_configurations` e o sync do Bitrix
-- continuam lendo `bitrix24_user_ids`); entram as equivalentes do Zapp.
--
-- Idempotente: ADD COLUMN IF NOT EXISTS + CREATE OR REPLACE com a mesma
-- assinatura de `get_pending_escalations` (20261221090000).

ALTER TABLE public.alert_configurations
  ADD COLUMN IF NOT EXISTS notify_zapp_message BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS zapp_recipients TEXT[];

COMMENT ON COLUMN public.alert_configurations.notify_zapp_message IS
  'Envia o alerta como mensagem pelo Zapp Web (contato ou grupo @g.us). Substitui notify_bitrix24_task.';
COMMENT ON COLUMN public.alert_configurations.zapp_recipients IS
  'Destinatarios do Zapp: telefone com DDI (ex.: 5511999998888) ou id de grupo (1203630...@g.us).';

-- Espelho do que ja estava ligado no Bitrix: quem recebia "tarefa" passa a
-- receber mensagem no Zapp, no mesmo alerta. So roda uma vez (coluna vazia).
UPDATE public.alert_configurations
   SET notify_zapp_message = TRUE
 WHERE COALESCE(notify_bitrix24_task, FALSE) = TRUE
   AND COALESCE(notify_zapp_message, FALSE) = FALSE
   AND COALESCE(array_length(zapp_recipients, 1), 0) = 0;

-- Escalonamento: troca o predicado do Bitrix pelo do Zapp. Sem isso, a
-- configuracao que liga o Zapp e desliga o Bitrix deixaria de gerar
-- escalonamento (o cron so enfileira quem tem destino alcancavel).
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
      OR (c.notify_zapp_message AND COALESCE(array_length(c.zapp_recipients, 1), 0) > 0)
      OR (c.notify_n8n_webhook AND c.n8n_webhook_url IS NOT NULL)
      OR (COALESCE(array_length(c.fallback_recipients, 1), 0) > 0)
    );
$function$;

-- Least privilege: SECURITY DEFINER executavel por anon vazaria alertas
-- (titulo, mensagem, pedido) para quem tem so a chave do bundle.
REVOKE ALL ON FUNCTION public.get_pending_escalations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_pending_escalations() TO service_role;

COMMENT ON FUNCTION public.get_pending_escalations() IS
  'P-15/PE-7: so devolve alertas das ultimas 24h com configuracao ligada E destinatario (notify_* + lista nao vazia). 20261229000000: canal bitrix24 trocado por notify_zapp_message.';
