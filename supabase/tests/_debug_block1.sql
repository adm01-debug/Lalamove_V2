-- corrida do Loggi de ponta a ponta (E284 / #1880): vinculo, motorista, visao por papel,
-- falha registrada, valor do teto, despachante de minuto em minuto e grants.
\set ON_ERROR_STOP on
\set QUIET on

-- =============================================================================
DO $t$
DECLARE
  v_o1 uuid := '00000000-0000-0000-0000-0000000000a1';
  v_o2 uuid := '00000000-0000-0000-0000-0000000000a2';
  v_o3 uuid := '00000000-0000-0000-0000-0000000000a3';
  v_row record;
  v_erro text;
  v_sqlstate text;
  v_ret text;
  v_json jsonb;
  v_falhou boolean;
  v_ev uuid;
BEGIN
  INSERT INTO public.lalamove_orders (id, lalamove_id, status, pickup_address, delivery_address, customer_name, customer_phone, vehicle_type, total_cost, currency, driver_phone, pickup_contact_phone, driver_id)
  VALUES (v_o1, 'LALA-1', 'PENDING', 'Rua A', 'Rua B', 'Maria Cliente', '+5511999990001', 'MOTORCYCLE', 20, 'BRL', '+5511988880001', '+5511977770001', '00000000-0000-0000-0000-0000000000d1'),
         (v_o2, 'LALA-2', 'PENDING', 'Rua C', 'Rua D', 'Joao Cliente', '+5511999990002', 'MOTORCYCLE', 30, 'BRL', NULL, NULL, NULL),
         (v_o3, 'LALA-3', 'PENDING', 'Rua E', 'Rua F', 'Ana Cliente', '+5511999990003', 'MOTORCYCLE', 40, 'BRL', NULL, NULL, NULL);
  INSERT INTO public.drivers (id, name, vehicle_plate) VALUES ('00000000-0000-0000-0000-0000000000d1', 'Joao Silva', ' ABC1D23 ');

  -- ------------------------------ C1: vincular ------------------------------
  v_ret := public.promo_corrida_do_loggi_receber('{"loggi_corrida_id":"C1"}',
    '{"tipo":"coleta","valor_maximo":150,"paradas":[{"papel":"coleta"},{"papel":"entrega"}]}', '00000000-0000-0000-0000-0000000000e1');
  IF v_ret <> 'recebida' THEN RAISE EXCEPTION 'FALHOU: receber C1 devolveu %', v_ret; END IF;
  IF public.promo_corrida_do_loggi_vincular('C1', v_o1) <> 'vinculada' THEN
    RAISE EXCEPTION 'FALHOU: primeiro vinculo de C1 nao confirmou';
  END IF;
  IF public.promo_corrida_do_loggi_vincular(' C1 ', v_o1) <> 'vinculada' THEN
    RAISE EXCEPTION 'FALHOU: vincular de novo o mesmo pedido nao e idempotente';
  END IF;
  IF (SELECT lalamove_order_id FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'C1') IS DISTINCT FROM v_o1 THEN
    RAISE EXCEPTION 'FALHOU: C1 sem o pedido %', v_o1;
  END IF;
  -- Corrida ja vinculada: receber de novo nao troca o pedido e responde ja_vinculada.
  v_ret := public.promo_corrida_do_loggi_receber('{"loggi_corrida_id":"C1","loggi_coleta_id":"COL-1"}',
    '{"tipo":"entrega","valor_maximo":999,"paradas":[{"papel":"coleta"},{"papel":"entrega"}]}');
  IF v_ret <> 'ja_vinculada' THEN RAISE EXCEPTION 'FALHOU: receber C1 vinculada devolveu %', v_ret; END IF;
  SELECT * INTO v_row FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'C1';
  IF v_row.lalamove_order_id IS DISTINCT FROM v_o1 OR v_row.valor_maximo <> 150 OR v_row.tipo <> 'coleta' OR v_row.loggi_coleta_id <> 'COL-1' THEN
    RAISE EXCEPTION 'FALHOU: upsert de receber sobrescreveu dado de C1: % / % / %', v_row.valor_maximo, v_row.tipo, v_row.loggi_coleta_id;
  END IF;

  -- Segundo pedido para a mesma corrida: recusa com o pedido que ja esta la (e nao 'vinculada').
  v_falhou := false;
  BEGIN
    PERFORM public.promo_corrida_do_loggi_vincular('C1', v_o2);
  EXCEPTION WHEN OTHERS THEN
    v_falhou := true; v_erro := SQLERRM; v_sqlstate := SQLSTATE;
  END;
  IF NOT v_falhou OR v_sqlstate <> '23505' OR v_erro <> format('corrida_ja_vinculada: corrida C1 ja tem o pedido %s', v_o1) THEN
    RAISE EXCEPTION 'FALHOU: segundo pedido em C1: falhou=% erro=% (%)', v_falhou, v_erro, v_sqlstate;
  END IF;
  IF (SELECT lalamove_order_id FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'C1') IS DISTINCT FROM v_o1 THEN
    RAISE EXCEPTION 'FALHOU: o segundo pedido sobrescreveu o primeiro em C1';
  END IF;

  -- Pedido da corrida C1 tentando atender outra corrida: recusa.
  v_ret := public.promo_corrida_do_loggi_receber('{"loggi_corrida_id":"C2"}', '{"paradas":[{},{}]}');
  v_falhou := false;
  BEGIN
    PERFORM public.promo_corrida_do_loggi_vincular('C2', v_o1);
  EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM; v_sqlstate := SQLSTATE;
  END;
  IF NOT v_falhou OR v_sqlstate <> '23505' OR v_erro <> format('corrida_ja_vinculada: pedido %s ja atende outra corrida', v_o1) THEN
    RAISE EXCEPTION 'FALHOU: pedido repetido em outra corrida: falhou=% erro=%', v_falhou, v_erro;
  END IF;
  IF (SELECT lalamove_order_id FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'C2') IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: C2 ficou com pedido depois da recusa';
  END IF;

  -- Vinculo incompleto.
  FOR v_ret IN SELECT unnest(ARRAY['a', 'b']) LOOP
    v_falhou := false;
    BEGIN
      IF v_ret = 'a' THEN PERFORM public.promo_corrida_do_loggi_vincular(NULL, v_o2);
      ELSE PERFORM public.promo_corrida_do_loggi_vincular('C2', NULL); END IF;
    EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM; v_sqlstate := SQLSTATE;
    END;
    IF NOT v_falhou OR v_sqlstate <> '22023' OR v_erro <> 'vinculo_incompleto' THEN
      RAISE EXCEPTION 'FALHOU: vinculo incompleto aceito (% / %)', v_sqlstate, v_erro;
    END IF;
  END LOOP;

  -- Corrida que ja nasceu com o pedido (linha existente, sem conflito): do update mantem o dele.
  INSERT INTO public.promo_corrida_do_loggi (loggi_corrida_id, lalamove_order_id, criada_por, ultimo_erro)
  VALUES ('C3', v_o3, 'corrida', 'erro antigo');
  RAISE NOTICE 'C3 existe? %', (select lalamove_order_id from public.promo_corrida_do_loggi where loggi_corrida_id='C3');
  IF public.promo_corrida_do_loggi_vincular('C3', v_o3) <> 'vinculada' THEN
    RAISE EXCEPTION 'FALHOU: vincular corrida ja do mesmo pedido nao confirmou';
  END IF;
  IF (SELECT ultimo_erro FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'C3') IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: vincular nao limpou o ultimo_erro de C3';
  END IF;
  -- A linha existente e de outro pedido: o do update mantem o primeiro e o RETURNING traz esse primeiro.
  INSERT INTO public.promo_corrida_do_loggi (loggi_corrida_id, lalamove_order_id, criada_por)
  VALUES ('C4', v_o2, 'corrida');
  RAISE NOTICE 'C4 na tabela antes: [%]', (SELECT lalamove_order_id FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'C4');
  v_falhou := false;
  BEGIN
    PERFORM public.promo_corrida_do_loggi_vincular('C4', v_o3);
  EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM; v_sqlstate := SQLSTATE;
  END;
  RAISE NOTICE 'C4: falhou=% sqlstate=% erro=[%] esperado=[%] igual=%', v_falhou, v_sqlstate, v_erro, format('corrida_ja_vinculada: corrida C4 ja tem o pedido %s', v_o2), (v_erro = format('corrida_ja_vinculada: corrida C4 ja tem o pedido %s', v_o2));
  IF NOT v_falhou OR v_sqlstate <> '23505' OR v_erro <> format('corrida_ja_vinculada: corrida C4 ja tem o pedido %s', v_o2) THEN
    RAISE EXCEPTION 'FALHOU: C4 com outro pedido: falhou=% erro=%', v_falhou, v_erro;
  END IF;
  IF (SELECT lalamove_order_id FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'C4') IS DISTINCT FROM v_o2 THEN
    RAISE EXCEPTION 'FALHOU: C4 trocou de pedido';
  END IF;

  -- ------------------------------ C1: motorista -----------------------------
  v_json := public.promo_corrida_do_loggi_motorista(v_o1);
  IF v_json IS DISTINCT FROM jsonb_build_object('motorista_primeiro_nome', 'Joao', 'veiculo_placa', 'ABC1D23', 'loggi_corrida_id', 'C1') THEN
    RAISE EXCEPTION 'FALHOU: motorista de C1: %', v_json;
  END IF;
  v_json := public.promo_corrida_do_loggi_motorista(v_o2);
  IF v_json IS DISTINCT FROM jsonb_build_object('loggi_corrida_id', 'C2') THEN
    RAISE EXCEPTION 'FALHOU: motorista sem motorista/pedido pendente: %', v_json;
  END IF;

  RAISE NOTICE 'ok: C1 receber, vinculo idempotente, segundo pedido recusado, motorista';
END $t$;

-- =============================================================================
