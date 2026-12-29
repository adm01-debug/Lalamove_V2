-- Segunda metade de 20261219104400_checks_colunas_status_canal_tipo.sql (item 799).
--
-- O primeiro arquivo cria os 8 CHECKs como NOT VALID: linha nova ja e barrada,
-- mas as linhas antigas nao foram conferidas. Aqui elas sao conferidas.
--
-- VALIDATE CONSTRAINT pede SHARE UPDATE EXCLUSIVE: le a tabela inteira, mas NAO
-- bloqueia INSERT/UPDATE/DELETE nem SELECT (so outro DDL na mesma tabela).
--
-- Se alguma linha antiga estiver fora do dominio, este arquivo falha com
-- "check constraint ... is violated by some row" e nada dele e aplicado; o CHECK
-- do primeiro arquivo continua valendo para linha nova. Para achar a linha, rode
-- (so leitura) o SELECT da tabela citada no erro, por exemplo:
--   SELECT channel, count(*) FROM public.alerts_sent
--    WHERE split_part(channel, ':', 1) NOT IN ('whatsapp','email','slack','sms',
--          'zapp_grupo','zapp_message','n8n','bitrix24','none') GROUP BY 1;
--
-- O indice de reprocessamento veio do primeiro arquivo para ca: CREATE INDEX
-- varre alerts_sent segurando SHARE (bloqueia escrita em alerts_sent durante a
-- construcao); separado, nao prende os locks das outras tabelas.
--
-- Reversao: nada a desfazer nos VALIDATE (so marcam o CHECK como conferido).
-- Indice: `DROP INDEX IF EXISTS public.idx_alerts_sent_failed_retry;`.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.runtime_error_logs   VALIDATE CONSTRAINT runtime_error_logs_severity_valid;
ALTER TABLE public.query_telemetry      VALIDATE CONSTRAINT query_telemetry_severity_valid;
ALTER TABLE public.alert_configurations VALIDATE CONSTRAINT alert_configurations_channel_valid;
ALTER TABLE public.driver_evaluations   VALIDATE CONSTRAINT driver_evaluations_risk_level_valid;
ALTER TABLE public.alerts_sent          VALIDATE CONSTRAINT alerts_sent_status_valid;
ALTER TABLE public.alerts_sent          VALIDATE CONSTRAINT alerts_sent_channel_valid;
ALTER TABLE public.drivers              VALIDATE CONSTRAINT drivers_risk_level_valid;
ALTER TABLE public.lalamove_orders      VALIDATE CONSTRAINT lalamove_orders_internal_status_valid;

-- O indice de reprocessamento nasceu com WHERE status = 'FAILED' (maiusculo,
-- 20260715203300) e o codigo grava 'failed': o indice nunca foi usado.
DROP INDEX IF EXISTS public.idx_alerts_sent_failed_retry;
CREATE INDEX IF NOT EXISTS idx_alerts_sent_failed_retry
  ON public.alerts_sent (created_at)
  WHERE status = 'failed';

COMMIT;
