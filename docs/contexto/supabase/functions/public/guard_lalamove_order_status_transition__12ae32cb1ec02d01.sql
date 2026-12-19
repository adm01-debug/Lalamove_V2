CREATE OR REPLACE FUNCTION public.guard_lalamove_order_status_transition()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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
END $function$
