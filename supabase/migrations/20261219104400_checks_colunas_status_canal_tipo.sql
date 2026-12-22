-- CHECKs nos dominios de status/canal/severidade que estavam como texto livre.
--
-- Causa (medida em producao, 22/12/2026): `alerts_sent.status` recebia valores
-- sem padrao (`failed`, `FAILED`, `retry:failed`), o que tornava o indice de
-- retentativa morto (`WHERE status = 'FAILED'` nao casava com o que a fila
-- grava) e impedia qualquer filtro confiavel na tela. O mesmo valia para canal,
-- severidade e risco.
--
-- Antes de cada constraint, normaliza so o que ja esta fora do dominio para o
-- valor neutro mais proximo -- nenhuma linha e apagada.
--
-- Reversao: DROP CONSTRAINT de cada nome `chk_*` abaixo.

-- ── alerts_sent.status / channel ───────────────────────────────────────────
UPDATE public.alerts_sent
   SET status = lower(split_part(status, ':', 1))
 WHERE status IS NOT NULL AND status <> lower(split_part(status, ':', 1));

UPDATE public.alerts_sent
   SET status = 'failed'
 WHERE status IS NOT NULL
   AND lower(status) NOT IN ('pending', 'sent', 'failed', 'skipped');

UPDATE public.alerts_sent
   SET channel = lower(channel)
 WHERE channel IS NOT NULL AND channel <> lower(channel);

UPDATE public.alerts_sent
   SET channel = 'none'
 WHERE channel IS NOT NULL
   AND lower(channel) NOT IN ('email', 'sms', 'whatsapp', 'slack', 'n8n', 'push', 'zapp', 'none');

ALTER TABLE public.alerts_sent DROP CONSTRAINT IF EXISTS chk_alerts_sent_status;
ALTER TABLE public.alerts_sent
  ADD CONSTRAINT chk_alerts_sent_status
  CHECK (status IS NULL OR lower(status) IN ('pending', 'sent', 'failed', 'skipped'));

ALTER TABLE public.alerts_sent DROP CONSTRAINT IF EXISTS chk_alerts_sent_channel;
ALTER TABLE public.alerts_sent
  ADD CONSTRAINT chk_alerts_sent_channel
  CHECK (channel IS NULL OR lower(channel) IN ('email', 'sms', 'whatsapp', 'slack', 'n8n', 'push', 'zapp', 'none'));

-- O indice de retentativa passa a casar com o que a fila grava.
DROP INDEX IF EXISTS public.idx_alerts_sent_failed_retry;
CREATE INDEX idx_alerts_sent_failed_retry
  ON public.alerts_sent (alert_id, created_at)
  WHERE status = 'failed';

-- ── alert_configurations.channel ───────────────────────────────────────────
UPDATE public.alert_configurations
   SET channel = 'none'
 WHERE channel IS NOT NULL
   AND lower(channel) NOT IN ('email', 'sms', 'whatsapp', 'slack', 'n8n', 'push', 'zapp', 'none');

ALTER TABLE public.alert_configurations DROP CONSTRAINT IF EXISTS chk_alert_configurations_channel;
ALTER TABLE public.alert_configurations
  ADD CONSTRAINT chk_alert_configurations_channel
  CHECK (channel IS NULL OR lower(channel) IN ('email', 'sms', 'whatsapp', 'slack', 'n8n', 'push', 'zapp', 'none'));

-- ── severidade ─────────────────────────────────────────────────────────────
UPDATE public.runtime_error_logs SET severity = lower(severity)
 WHERE severity IS NOT NULL AND severity <> lower(severity);

ALTER TABLE public.runtime_error_logs DROP CONSTRAINT IF EXISTS chk_runtime_error_logs_severity;
ALTER TABLE public.runtime_error_logs
  ADD CONSTRAINT chk_runtime_error_logs_severity
  CHECK (severity IS NULL OR lower(severity) IN ('debug', 'info', 'warning', 'error', 'critical', 'fatal'));

UPDATE public.query_telemetry SET severity = lower(severity)
 WHERE severity IS NOT NULL AND severity <> lower(severity);

ALTER TABLE public.query_telemetry DROP CONSTRAINT IF EXISTS chk_query_telemetry_severity;
ALTER TABLE public.query_telemetry
  ADD CONSTRAINT chk_query_telemetry_severity
  CHECK (severity IS NULL OR lower(severity) IN ('debug', 'info', 'warning', 'error', 'critical', 'fatal'));

-- ── risco ──────────────────────────────────────────────────────────────────
ALTER TABLE public.drivers DROP CONSTRAINT IF EXISTS chk_drivers_risk_level;
ALTER TABLE public.drivers
  ADD CONSTRAINT chk_drivers_risk_level
  CHECK (risk_level IS NULL OR lower(risk_level) IN ('low', 'medium', 'high', 'critical'));

ALTER TABLE public.driver_evaluations DROP CONSTRAINT IF EXISTS chk_driver_evaluations_risk_level;
ALTER TABLE public.driver_evaluations
  ADD CONSTRAINT chk_driver_evaluations_risk_level
  CHECK (risk_level IS NULL OR lower(risk_level) IN ('low', 'medium', 'high', 'critical'));

-- ── status interno dos pedidos ─────────────────────────────────────────────
ALTER TABLE public.lalamove_orders DROP CONSTRAINT IF EXISTS chk_lalamove_orders_internal_status;
ALTER TABLE public.lalamove_orders
  ADD CONSTRAINT chk_lalamove_orders_internal_status
  CHECK (internal_status IS NULL OR internal_status IN ('aguardando', 'atribuido', 'coletado', 'em_rota', 'entregue', 'cancelado', 'falhou'));
