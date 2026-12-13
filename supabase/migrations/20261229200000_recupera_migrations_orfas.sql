-- Etapa 250 (recuperacao de trabalho parcial): cinco migrations de agentes
-- anteriores existiam so em branches/refs e nunca chegaram a `main`. Cada bloco
-- abaixo preserva o conteudo original e e idempotente por construcao
-- (DO/pg_constraint, IF NOT EXISTS, DROP TRIGGER IF EXISTS, unschedule antes de
-- schedule), portanto reaplicar num banco que porventura ja tenha o objeto nao
-- falha.
--
-- Conferido contra `main` em 2026-12-14. NAO entraram aqui por ja terem
-- equivalente na main ou em PR propria: revoke_anon_geo_rpcs (blob identico na
-- main), rotate_tokens_cron (20261206180000_cron_rotate_tokens), driver_evaluations_failure_rate_percentual,
-- tracking_events_fks, limpar_webhook_events_antigos (20261220090000),
-- decide_driver_approval (20261208090000_aprovacao_motorista_transacional),
-- email_has_account (PR #1014), retry_job_manual (PR #1016) e edge_secrets_resend
-- (PR #1017).
--
-- REVERTER: cada bloco traz o DROP/unschedule correspondente no proprio
-- comentario de origem quando existe.

-- --- origem: 20261201140000 (supabase/migrations/20261201140000_status_history_guard.sql)
-- Etapa 130 (M-051): o historico do pedido so aceita status que existe.
--
-- A coluna virou `text` em 20261122120100 (migration :55-64) e, sem CHECK, os autores
-- dos eventos que nao mudam status (POD, codigo de entrega, pedido substituido, pedido
-- editado, valor alterado) usaram 'ON_GOING' como valor de preenchimento. A tela lia
-- cada linha como transicao e marcava "fora de ordem" num pedido saudavel; quem audita
-- um atraso le um historico que nao aconteceu.
--
-- A trava impede valor inventado. Evento sem mudanca de estado continua registrado no
-- historico (com o status real do momento) e e reconhecido pela tela pelo motivo
-- (src/lib/lalamoveTimeline.ts, EVENT_ONLY_REASON_PREFIXES).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.lalamove_status_history'::regclass
       AND conname = 'lalamove_status_history_status_vocabulary'
  ) THEN
    ALTER TABLE public.lalamove_status_history
      ADD CONSTRAINT lalamove_status_history_status_vocabulary
      CHECK (status IN (
        'PENDING','QUOTED','ASSIGNING_DRIVER','MATCHED','ACCEPTED','ON_GOING',
        'PICKED_UP','DELIVERING','COMPLETED','CANCELLED','CANCELED','REJECTED','EXPIRED',
        'FAILED','DRIVER_CANCELLED'
      )) NOT VALID;
  END IF;
END $$;

-- NOT VALID: vale para toda escrita nova sem travar a aplicacao caso exista linha
-- historica fora do vocabulario. A validacao pode ser feita depois, apos checar:
--   select distinct status from public.lalamove_status_history
--    where status not in (...lista acima...);

COMMENT ON CONSTRAINT lalamove_status_history_status_vocabulary ON public.lalamove_status_history IS
  'Etapa 130: evento sem mudanca de status nao pode inventar valor (era ON_GOING).';

-- --- origem: 20261201150000 (supabase/migrations/20261201150000_lalamove_orders_status_transition_guard.sql)
-- Etapa 127 (M-048): a ordem dos estados do pedido passa a ser garantida pelo banco.
--
-- `shouldApplyStatusTransition` (src/lib/lalamoveGuards.ts) e `decideTransition`
-- (_shared/orderStatus.ts) existem e estao testadas, mas so a segunda tem chamador
-- (lalamove-webhook/orderStatusUpdate.ts). Quem escrever `lalamove_orders.status` por
-- fora do webhook - RPC, SQL manual, edge futura - nao tem trava nenhuma, e a documentacao
-- (docs/pendencias/P-09) afirmava o contrario.
--
-- Trava aqui, no ponto unico de escrita da tabela:
--   * estado final (COMPLETED/CANCELLED/REJECTED/EXPIRED) nunca e sobrescrito por outro;
--   * estado nao regride no fluxo feliz (PENDING=0, ON_GOING=1, PICKED_UP=2, COMPLETED=4);
--   * a escrita do proprio estado atual (reenvio idempotente) e permitida.
--
-- Nao bloqueia: pedido sem status anterior, status igual, nem a passagem para cancelado a
-- partir de qualquer estado vivo (cancelamento e decisao de negocio, nao regressao).

CREATE OR REPLACE FUNCTION public.guard_lalamove_order_status_transition()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_posto_atual  integer;
  v_posto_novo   integer;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- estado final e ponto sem volta
  IF OLD.status::text IN ('COMPLETED','CANCELLED','REJECTED','EXPIRED') THEN
    RAISE EXCEPTION 'pedido % ja esta em estado final (%): transicao para % bloqueada',
      OLD.id, OLD.status, NEW.status
      USING ERRCODE = 'check_violation',
            HINT = 'Reabra o pedido por uma RPC propria se isso for intencional.';
  END IF;

  IF NEW.status::text IN ('CANCELLED','REJECTED','EXPIRED') THEN
    RETURN NEW;   -- encerramento por decisao, de qualquer estado vivo
  END IF;

  v_posto_atual := CASE OLD.status::text
    WHEN 'PENDING'   THEN 0
    WHEN 'MATCHED'   THEN 0
    WHEN 'ON_GOING'  THEN 1
    WHEN 'PICKED_UP' THEN 2
    ELSE NULL END;
  v_posto_novo := CASE NEW.status::text
    WHEN 'PENDING'   THEN 0
    WHEN 'MATCHED'   THEN 0
    WHEN 'ON_GOING'  THEN 1
    WHEN 'PICKED_UP' THEN 2
    WHEN 'COMPLETED' THEN 4
    ELSE NULL END;

  IF v_posto_atual IS NOT NULL AND v_posto_novo IS NOT NULL AND v_posto_novo < v_posto_atual THEN
    RAISE EXCEPTION 'pedido %: transicao regressiva bloqueada (% -> %)', OLD.id, OLD.status, NEW.status
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END $$;

COMMENT ON FUNCTION public.guard_lalamove_order_status_transition() IS
  'Etapa 127: impede sobrescrever estado final e regredir a ordem dos estados do pedido.';

DROP TRIGGER IF EXISTS trg_guard_order_status_transition ON public.lalamove_orders;
CREATE TRIGGER trg_guard_order_status_transition
BEFORE UPDATE OF status ON public.lalamove_orders
FOR EACH ROW EXECUTE FUNCTION public.guard_lalamove_order_status_transition();

-- --- origem: 20261224120000 (opt_out) (supabase/migrations/20261224120000_alert_driver_opt_out.sql)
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

ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'DRIVER_OPT_OUT';

-- --- origem: 20261224120000 (opted_out) (supabase/migrations/20261224120000_alert_driver_opted_out.sql)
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

-- --- origem: 20261226153000 (supabase/migrations/20261226153000_alert_type_mensageria_operacional.sql)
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
