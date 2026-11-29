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
