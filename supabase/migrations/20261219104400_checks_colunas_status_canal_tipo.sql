-- Item 799 (C-banco §8.1): colunas de status/canal/tipo em texto livre ganham CHECK.
--
-- Valores tirados do que o codigo realmente grava hoje (nao de suposicao):
--   alerts_sent.status      -> 'sent' | 'failed' (send-notification/index.ts:1414);
--                              'pending' e o DEFAULT da coluna.
--   alerts_sent.channel     -> canais que o dispatch conhece (case em
--                              send-notification/index.ts:494-583) + 'none' nos
--                              dois caminhos que registram "nao enviado a ninguem"
--                              (:968 e :1326) + 'zapp_message' (colaborador sem
--                              telefone no espelho, recipient_unmapped, :1218-1225). O canal e gravado com sufixo de
--                              motivo quando o envio nem chega a sair
--                              (`whatsapp:opted_out`, `sms:invalid_phone`, ...),
--                              por isso o CHECK compara so o prefixo antes do ':'.
--   alert_configurations.channel -> canal da regra ('in_app', AlertConfigCard
--                              grava o toggle nele), canais de destinatario da
--                              grade da tela e 'email' do auto-aprovador. 'bitrix24'
--                              fica aceito so para nao barrar linha historica (o
--                              Bitrix24 foi descomissionado em 20261221150000).
--   runtime_error_logs.severity -> 'warning' | 'error' | 'critical'
--                              (src/services/errorMonitoring.ts:12).
--   query_telemetry.severity -> 'normal' | 'slow' | 'very_slow' | 'error'
--                              (error-monitor.ts, metering.ts, external-db-bridge:50,
--                              mcp-query:129).
--   drivers/driver_evaluations.risk_level -> 'LOW'|'MEDIUM'|'HIGH'|'CRITICAL'
--                              (_shared/risk.ts via src/lib/riskLevel.ts).
--   lalamove_orders.internal_status -> todos os valores do enum order_status,
--                              inclusive QUOTED, ASSIGNING_DRIVER e DELIVERING
--                              (20261122120000:16-18).
--
-- Revisao de 24/12/2026 (antes do primeiro apply):
--   * Todo CHECK entra NOT VALID: vale para linha nova na hora, sem varrer a
--     tabela. A varredura (VALIDATE CONSTRAINT, que nao bloqueia escrita) fica em
--     20261219104410_valida_checks_colunas_status_canal_tipo.sql. Antes, cada
--     ADD CONSTRAINT varria a tabela segurando ACCESS EXCLUSIVE e os locks das 7
--     tabelas se acumulavam ate o COMMIT (simulado: travou motoristas e pedidos e
--     chegou a deadlock com transacao que toca lalamove_orders e drivers).
--   * lock_timeout de 5 s: se uma tabela estiver ocupada, o apply desiste com
--     erro limpo em vez de enfileirar o trafego atras dele.
--   * Tabelas quentes por ultimo, para segurar o lock delas o menor tempo
--     possivel, e lalamove_orders ANTES de drivers: a FK lalamove_orders.driver_id
--     -> drivers faz o app travar pedido e depois motorista; na ordem inversa
--     (simulado) o app tomava deadlock.
--   * lock_timeout vale por comando, nao pelo arquivo: no pior caso cada ALTER
--     espera ate 5 s e as tabelas ja travadas ficam presas ate o COMMIT (alguns
--     segundos a mais). Sem varredura, o caso normal leva milissegundos.
--   * O indice de reprocessamento (CREATE INDEX varre alerts_sent) foi para o
--     arquivo de validacao.
--   * A medicao de 19/12 ("0 linhas fora do dominio") e anterior ao deploy que
--     passou a gravar 'zapp_message' (21/12); se houver linha fora do dominio, so
--     o VALIDATE do segundo arquivo falha, e o CHECK continua barrando linha nova.
--
-- Fica de fora, de proposito: `lalamove_orders.lalamove_status` guarda o status
-- CRU da Lalamove (payload.data.status, lalamove-webhook/index.ts:810). Nao ha
-- lista fechada do provedor; travar valor conhecido hoje quebraria a gravacao no
-- dia que a Lalamove mandar um estado novo. `lalamove_stop_proofs.
-- delivery_code_status` tem o mesmo problema (campo repassado da API v3).

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ── runtime_error_logs / query_telemetry ───────────────────────────────────
ALTER TABLE public.runtime_error_logs
  DROP CONSTRAINT IF EXISTS runtime_error_logs_severity_valid;
ALTER TABLE public.runtime_error_logs
  ADD CONSTRAINT runtime_error_logs_severity_valid
  CHECK (severity IN ('warning', 'error', 'critical')) NOT VALID;

ALTER TABLE public.query_telemetry
  DROP CONSTRAINT IF EXISTS query_telemetry_severity_valid;
ALTER TABLE public.query_telemetry
  ADD CONSTRAINT query_telemetry_severity_valid
  CHECK (severity IN ('normal', 'slow', 'very_slow', 'error')) NOT VALID;

-- ── alert_configurations ───────────────────────────────────────────────────
ALTER TABLE public.alert_configurations
  DROP CONSTRAINT IF EXISTS alert_configurations_channel_valid;
ALTER TABLE public.alert_configurations
  ADD CONSTRAINT alert_configurations_channel_valid
  CHECK (
    channel IN (
      'in_app', 'whatsapp', 'email', 'slack', 'sms', 'n8n', 'zapp_grupo', 'bitrix24'
    )
  ) NOT VALID;

-- ── risco do motorista (avaliacoes) ─────────────────────────────────────────
ALTER TABLE public.driver_evaluations
  DROP CONSTRAINT IF EXISTS driver_evaluations_risk_level_valid;
ALTER TABLE public.driver_evaluations
  ADD CONSTRAINT driver_evaluations_risk_level_valid
  CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')) NOT VALID;

-- ── alerts_sent ────────────────────────────────────────────────────────────
ALTER TABLE public.alerts_sent
  DROP CONSTRAINT IF EXISTS alerts_sent_status_valid;
ALTER TABLE public.alerts_sent
  ADD CONSTRAINT alerts_sent_status_valid
  CHECK (status IN ('pending', 'sent', 'failed')) NOT VALID;

ALTER TABLE public.alerts_sent
  DROP CONSTRAINT IF EXISTS alerts_sent_channel_valid;
ALTER TABLE public.alerts_sent
  ADD CONSTRAINT alerts_sent_channel_valid
  CHECK (
    split_part(channel, ':', 1) IN (
      'whatsapp', 'email', 'slack', 'sms', 'zapp_grupo', 'zapp_message', 'n8n', 'bitrix24', 'none'
    )
  ) NOT VALID;

-- ── lalamove_orders.internal_status (vocabulario interno, igual a status) ──
ALTER TABLE public.lalamove_orders
  DROP CONSTRAINT IF EXISTS lalamove_orders_internal_status_valid;
ALTER TABLE public.lalamove_orders
  ADD CONSTRAINT lalamove_orders_internal_status_valid
  CHECK (
    internal_status IS NULL
    OR internal_status IN (
      'PENDING', 'MATCHED', 'ON_GOING', 'PICKED_UP',
      'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED',
      'QUOTED', 'ASSIGNING_DRIVER', 'DELIVERING'
    )
  ) NOT VALID;

-- ── risco do motorista ─────────────────────────────────────────────────────
ALTER TABLE public.drivers
  DROP CONSTRAINT IF EXISTS drivers_risk_level_valid;
ALTER TABLE public.drivers
  ADD CONSTRAINT drivers_risk_level_valid
  CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')) NOT VALID;

COMMIT;
