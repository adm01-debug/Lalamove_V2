-- ============================================================================
-- Etapa 117 do plano de mensageria: alerta interno de opt-out do motorista.
--
-- Quando o motorista responde SAIR/PARAR, o telefone entra em
-- `notification_optouts` (ja implementado em zapp-callback/inbound-exec.ts).
-- Faltava a OPERACAO saber: o alerta nasce na aba de alertas do painel, e so
-- entao `alert_configurations` decide se tambem vai por canal (etapa 102).
--
-- Arquivo so com `ADD VALUE` (nao insere linha nesta mesma transacao), seguindo
-- o padrao de 20261122130000_geo_alert_types.sql.
-- ============================================================================

ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'DRIVER_OPTED_OUT';