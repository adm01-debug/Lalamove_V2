-- Etapas 92/117 do plano de mensageria: quando o motorista pede descadastro
-- ("SAIR"), o canal automatico e cortado e a operacao precisa resolver por
-- telefone. `alerts.type` e o enum `alert_type`, entao o aviso exige um valor
-- proprio — reusar `DRIVER_BLOCKED` misturaria bloqueio de risco com opt-out.
--
-- ADD VALUE nao roda na mesma transacao que usa o valor novo (mesma abordagem
-- de 20261126120000_messaging_foundation.sql): este arquivo so declara o valor.
ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'DRIVER_OPT_OUT';
