-- ============================================================================
-- Etapa 181 (UX-181) - tipo de alerta para regressao de navegacao.
--
-- Arquivo so com `ADD VALUE` (nao insere linha nesta mesma transacao), seguindo
-- o padrao de 20261223120000_messaging_alert_types.sql: o valor do enum e
-- usado em runtime por `public.navegacao_regressao` (migration seguinte).
-- ============================================================================

ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'NAVIGATION_REGRESSION';