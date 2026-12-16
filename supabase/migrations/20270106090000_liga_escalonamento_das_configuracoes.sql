-- Achado (16/12, auditoria dos canais de alerta): escalonamento nunca disparava.
--
-- Estado encontrado em producao: 22 de 22 `alert_configurations` com
-- `escalation_enabled = false` e `escalation_after_seconds` nulo/zero.
-- `get_pending_escalations()` (20270105090000) faz JOIN com o predicado
-- `c.escalation_enabled = true`, entao nenhum alerta era escalado — mesmo com
-- a funcao reconhecendo os dois canais do Zapp.
--
-- Prova do que isto NAO causa: com `escalation_enabled = true` a funcao ainda
-- devolve 0 linhas enquanto as configuracoes nao tiverem destino alcancavel
-- (`notify_zapp_message`/`notify_zapp_group` + destinatarios preenchidos).
-- Executado em transacao de teste com ROLLBACK antes de aplicar.
--
-- Idempotente: so toca quem esta desligado.

UPDATE public.alert_configurations
   SET escalation_enabled = TRUE,
       escalation_after_seconds = COALESCE(NULLIF(escalation_after_seconds, 0), 900),
       updated_at = now()
 WHERE escalation_enabled IS DISTINCT FROM TRUE;
