-- ============================================================================
-- Etapas 129 e 141 do plano de mensageria: tipos de alerta operacional.
--
-- `alerts.type` e enum (`alert_type`). Ate aqui so existia `GEO_BUDGET_WARNING`
-- para falar de orcamento, e nada para os sinais de mensageria: quem opera nao
-- recebia aviso de teto atingido, de canal de WhatsApp sem credencial, de taxa
-- de falha alta nem de mensagem presa na fila.
--
-- Arquivo so com `ADD VALUE` (nao insere linha nesta mesma transacao), seguindo
-- o padrao de 20261122130000_geo_alert_types.sql.
-- ============================================================================

ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_BUDGET_WARNING';
ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_BUDGET_EXCEEDED';
ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_FAILURE_RATE';
ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_CALLBACK_STUCK';
ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_CHANNEL_DOWN';
