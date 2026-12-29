-- Revalida os 8 CHECKs de 20261219104400_checks_colunas_status_canal_tipo.sql.
--
-- Por que existe (24/12/2026): a 20261219104410 (VALIDATE + indice) ja foi
-- aplicada e registrada em producao, mas a 104400 corrigida (que recria os CHECKs
-- como NOT VALID, aceitando 'zapp_message' em alerts_sent.channel e QUOTED/
-- ASSIGNING_DRIVER/DELIVERING em lalamove_orders.internal_status) ainda nao. Os
-- CHECKs que existem hoje em producao vieram da versao antiga da 104400, aplicada
-- fora do ledger: eles recusam 'zapp_message'. Quando a 104400 corrigida rodar, os
-- CHECKs voltam a NOT VALID; este arquivo os confere de novo. Ordem de aplicacao:
-- 104200 -> 104400 -> 104420.
--
-- VALIDATE CONSTRAINT pede SHARE UPDATE EXCLUSIVE: le a tabela, mas nao bloqueia
-- INSERT/UPDATE/DELETE nem SELECT. Em CHECK ja validado e um no-op. Se alguma linha
-- antiga estiver fora do dominio, o arquivo falha inteiro e o CHECK continua
-- barrando linha nova (ver o SELECT de diagnostico na 104410).
--
-- Reversao: nada a desfazer.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.runtime_error_logs   VALIDATE CONSTRAINT runtime_error_logs_severity_valid;
ALTER TABLE public.query_telemetry      VALIDATE CONSTRAINT query_telemetry_severity_valid;
ALTER TABLE public.alert_configurations VALIDATE CONSTRAINT alert_configurations_channel_valid;
ALTER TABLE public.driver_evaluations   VALIDATE CONSTRAINT driver_evaluations_risk_level_valid;
ALTER TABLE public.alerts_sent          VALIDATE CONSTRAINT alerts_sent_status_valid;
ALTER TABLE public.alerts_sent          VALIDATE CONSTRAINT alerts_sent_channel_valid;
ALTER TABLE public.lalamove_orders      VALIDATE CONSTRAINT lalamove_orders_internal_status_valid;
ALTER TABLE public.drivers              VALIDATE CONSTRAINT drivers_risk_level_valid;

COMMIT;
