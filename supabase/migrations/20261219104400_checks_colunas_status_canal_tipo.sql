-- Item 799 (C-banco §8.1): colunas de status/canal/tipo em texto livre ganham CHECK.
--
-- Valores tirados do que o codigo realmente grava hoje (nao de suposicao):
--   alerts_sent.status      -> 'sent' | 'failed' (send-notification/index.ts:1414);
--                              'pending' e o DEFAULT da coluna.
--   alerts_sent.channel     -> canais que o dispatch conhece (case em
--                              send-notification/index.ts:494-583) + 'none' nos
--                              dois caminhos que registram "nao enviado a ninguem"
--                              (:968 e :1326). O canal e gravado com sufixo de
--                              motivo quando o envio nem chega a sair
--                              (`whatsapp:opted_out`, `sms:invalid_phone`, ...),
--                              por isso o CHECK compara so o prefixo antes do ':'.
--   alert_configurations.channel -> canal da regra ('in_app', AlertConfigCard
--                              grava o toggle nele), canais de destinatario da
--                              grade da tela e 'email' do auto-aprovador. 'bitrix24'
--                              fica aceito porque o CHECK de fallback_channel
--                              (20260712221144) ainda aceita esse valor.
--   runtime_error_logs.severity -> 'warning' | 'error' | 'critical'
--                              (src/services/errorMonitoring.ts:12).
--   query_telemetry.severity -> 'normal' | 'slow' | 'very_slow' | 'error'
--                              (error-monitor.ts, metering.ts, external-db-bridge:50,
--                              mcp-query:129).
--   drivers/driver_evaluations.risk_level -> 'LOW'|'MEDIUM'|'HIGH'|'CRITICAL'
--                              (_shared/risk.ts via src/lib/riskLevel.ts).
--   lalamove_orders.internal_status -> enum order_status (mesmos valores de
--                              lalamove_orders.status).
--
-- Nenhum CHECK e NOT VALID: as quatro tabelas foram medidas em producao em
-- 19/12/2026 (0 linhas fora dos dominios acima), entao a validacao passa.
--
-- Fica de fora, de proposito: `lalamove_orders.lalamove_status` guarda o status
-- CRU da Lalamove (payload.data.status, lalamove-webhook/index.ts:810). Nao ha
-- lista fechada do provedor; travar valor conhecido hoje quebraria a gravacao no
-- dia que a Lalamove mandar um estado novo. `lalamove_stop_proofs.
-- delivery_code_status` tem o mesmo problema (campo repassado da API v3).

BEGIN;

-- ── alerts_sent ────────────────────────────────────────────────────────────
ALTER TABLE public.alerts_sent
  DROP CONSTRAINT IF EXISTS alerts_sent_status_valid;
ALTER TABLE public.alerts_sent
  ADD CONSTRAINT alerts_sent_status_valid
  CHECK (status IN ('pending', 'sent', 'failed'));

ALTER TABLE public.alerts_sent
  DROP CONSTRAINT IF EXISTS alerts_sent_channel_valid;
ALTER TABLE public.alerts_sent
  ADD CONSTRAINT alerts_sent_channel_valid
  CHECK (
    split_part(channel, ':', 1) IN (
      'whatsapp', 'email', 'slack', 'sms', 'zapp_grupo', 'n8n', 'bitrix24', 'none'
    )
  );

-- O indice de reprocessamento nasceu com WHERE status = 'FAILED' (maiusculo,
-- 20260715203300) e o codigo grava 'failed': o indice nunca foi usado.
DROP INDEX IF EXISTS public.idx_alerts_sent_failed_retry;
CREATE INDEX IF NOT EXISTS idx_alerts_sent_failed_retry
  ON public.alerts_sent (created_at)
  WHERE status = 'failed';

-- ── alert_configurations ───────────────────────────────────────────────────
ALTER TABLE public.alert_configurations
  DROP CONSTRAINT IF EXISTS alert_configurations_channel_valid;
ALTER TABLE public.alert_configurations
  ADD CONSTRAINT alert_configurations_channel_valid
  CHECK (
    channel IN (
      'in_app', 'whatsapp', 'email', 'slack', 'sms', 'n8n', 'zapp_grupo', 'bitrix24'
    )
  );

-- ── runtime_error_logs / query_telemetry ───────────────────────────────────
ALTER TABLE public.runtime_error_logs
  DROP CONSTRAINT IF EXISTS runtime_error_logs_severity_valid;
ALTER TABLE public.runtime_error_logs
  ADD CONSTRAINT runtime_error_logs_severity_valid
  CHECK (severity IN ('warning', 'error', 'critical'));

ALTER TABLE public.query_telemetry
  DROP CONSTRAINT IF EXISTS query_telemetry_severity_valid;
ALTER TABLE public.query_telemetry
  ADD CONSTRAINT query_telemetry_severity_valid
  CHECK (severity IN ('normal', 'slow', 'very_slow', 'error'));

-- ── risco do motorista ─────────────────────────────────────────────────────
ALTER TABLE public.drivers
  DROP CONSTRAINT IF EXISTS drivers_risk_level_valid;
ALTER TABLE public.drivers
  ADD CONSTRAINT drivers_risk_level_valid
  CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'));

ALTER TABLE public.driver_evaluations
  DROP CONSTRAINT IF EXISTS driver_evaluations_risk_level_valid;
ALTER TABLE public.driver_evaluations
  ADD CONSTRAINT driver_evaluations_risk_level_valid
  CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'));

-- ── lalamove_orders.internal_status (vocabulario interno, igual a status) ──
ALTER TABLE public.lalamove_orders
  DROP CONSTRAINT IF EXISTS lalamove_orders_internal_status_valid;
ALTER TABLE public.lalamove_orders
  ADD CONSTRAINT lalamove_orders_internal_status_valid
  CHECK (
    internal_status IS NULL
    OR internal_status IN (
      'PENDING', 'MATCHED', 'ON_GOING', 'PICKED_UP',
      'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED'
    )
  );

COMMIT;