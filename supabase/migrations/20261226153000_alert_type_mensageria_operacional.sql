-- Etapas 129 e 141 -- os cinco alertas operacionais de mensageria precisam
-- existir no enum `alert_type`; sem o valor, o INSERT em `alerts` feito por
-- `_shared/messaging/ops-alerts.ts` estoura com "invalid input value for enum"
-- e o cron de `check-driver-alerts` cai inteiro.
--
-- Arquivo separado de proposito: `ALTER TYPE ... ADD VALUE` nao roda dentro de
-- transacao que usa o valor (ver .github/workflows/apply-migrations.yml).

ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_BUDGET_WARNING';
ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_BUDGET_EXCEEDED';
ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_FAILURE_RATE';
ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_CALLBACK_STUCK';
ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'MESSAGING_CHANNEL_DOWN';
