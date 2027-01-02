-- Fila de aprovacao manual de motoristas (E016 / OBS-F-02). Roda em banco proprio,
-- sobre a migration real 20270109120000, que define o indice unico parcial.
-- Prova que a gravacao usada por `evaluate-driver` (INSERT) cria a pendencia, que
-- a repetida sai como 23505, e que o UPSERT antigo falhava em toda gravacao.
DO $$
DECLARE
  v_driver uuid := gen_random_uuid();
  v_order uuid := gen_random_uuid();
  v_total int;
BEGIN
  BEGIN
    INSERT INTO public.driver_approval_queue (driver_id, order_id) VALUES (v_driver, v_order)
      ON CONFLICT (driver_id, order_id) DO NOTHING;
    RAISE EXCEPTION 'ON CONFLICT sem predicado deveria falhar com 42P10';
  EXCEPTION WHEN invalid_column_reference THEN NULL;
  END;

  INSERT INTO public.driver_approval_queue (driver_id, order_id) VALUES (v_driver, v_order), (v_driver, NULL);

  BEGIN
    INSERT INTO public.driver_approval_queue (driver_id, order_id) VALUES (v_driver, v_order);
    RAISE EXCEPTION 'pendencia repetida do mesmo pedido deveria dar 23505';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.driver_approval_queue (driver_id, order_id) VALUES (v_driver, NULL);
    RAISE EXCEPTION 'pendencia repetida sem pedido deveria dar 23505';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- Decidida a pendencia, uma nova avaliacao do mesmo par volta para a fila.
  UPDATE public.driver_approval_queue SET status = 'APPROVED' WHERE order_id = v_order;
  INSERT INTO public.driver_approval_queue (driver_id, order_id) VALUES (v_driver, v_order);

  SELECT count(*) INTO v_total FROM public.driver_approval_queue WHERE status = 'PENDING';
  IF v_total <> 2 THEN RAISE EXCEPTION 'esperava 2 pendencias, veio %', v_total; END IF;
END $$;
SELECT 'OK - fila de aprovacao' AS resultado;
