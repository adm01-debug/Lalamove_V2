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
  v_o4 uuid := '00000000-0000-0000-0000-0000000000a4';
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
         (v_o3, 'LALA-3', 'PENDING', 'Rua E', 'Rua F', 'Ana Cliente', '+5511999990003', 'MOTORCYCLE', 40, 'BRL', NULL, NULL, NULL),
         (v_o4, 'LALA-4', 'PENDING', 'Rua G', 'Rua H', 'Pedro Cliente', '+5511999990004', 'MOTORCYCLE', 50, 'BRL', NULL, NULL, NULL);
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
  IF public.promo_corrida_do_loggi_vincular('C3', v_o3) <> 'vinculada' THEN
    RAISE EXCEPTION 'FALHOU: vincular corrida ja do mesmo pedido nao confirmou';
  END IF;
  IF (SELECT ultimo_erro FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'C3') IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: vincular nao limpou o ultimo_erro de C3';
  END IF;
  -- A linha existente e de outro pedido: o do update mantem o primeiro e o RETURNING traz esse primeiro.
  INSERT INTO public.promo_corrida_do_loggi (loggi_corrida_id, lalamove_order_id, criada_por)
  VALUES ('C4', v_o2, 'corrida');
  v_falhou := false;
  BEGIN
    PERFORM public.promo_corrida_do_loggi_vincular('C4', v_o4);
  EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM; v_sqlstate := SQLSTATE;
  END;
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
  IF v_json IS DISTINCT FROM jsonb_build_object('loggi_corrida_id', 'C4') THEN
    RAISE EXCEPTION 'FALHOU: motorista sem motorista/pedido pendente: %', v_json;
  END IF;

  RAISE NOTICE 'ok: C1 receber, vinculo idempotente, segundo pedido recusado, motorista';
END $t$;

-- =============================================================================
-- C2: despachante de minuto em minuto
-- =============================================================================
\echo 'C2INICIO'
DO $t$
DECLARE
  v_r bigint;
  v_ev uuid := gen_random_uuid();
BEGIN
  SET LOCAL client_min_messages = warning;
  -- Sem destino ativo: nada.
  IF public.eventos_invoke_despachante() IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: despachante chamou sem destino'; END IF;
  INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env) VALUES ('loggi', 'https://exemplo.invalid/hook', ARRAY['corrida.status'], 'PROMO_EVENTOS_HMAC_LOGGI');
  -- Destino ativo, sem segredo do cron no Vault: avisa e nao chama.
  IF public.eventos_invoke_despachante() IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: despachante chamou sem segredo'; END IF;
  INSERT INTO vault.secrets (name, secret) VALUES ('promo_eventos_cron_secret', 'curto');
  IF public.eventos_invoke_despachante() IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: despachante aceitou segredo curto'; END IF;
  UPDATE vault.secrets SET secret = repeat('a', 32) WHERE name = 'promo_eventos_cron_secret';
  -- Segredo ok, mas nenhuma entrega vencendo.
  IF public.eventos_invoke_despachante() IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: despachante chamou sem entrega vencida'; END IF;
  INSERT INTO public.outbox (evento_id, tipo, origem, ids, dados, chave_unica) VALUES (v_ev, 'corrida.status', 'loggi', '{}', '{}', 'k1');
  INSERT INTO public.outbox_entregas (evento_id, destino, status, proxima_tentativa_em) VALUES (v_ev, 'loggi', 'pendente', now() - interval '1 minute');
  -- Pendente vencida, sem dispatcher_key: avisa e nao chama.
  IF public.eventos_invoke_despachante() IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: despachante chamou sem dispatcher_key'; END IF;
  IF (SELECT count(*) FROM net.http_chamadas) <> 0 THEN RAISE EXCEPTION 'FALHOU: chamada http sem chave'; END IF;
  INSERT INTO vault.secrets (name, secret) VALUES ('dispatcher_key', 'chave-de-teste');
  v_r := public.eventos_invoke_despachante();
  IF v_r IS NULL OR (SELECT count(*) FROM net.http_chamadas WHERE id = v_r AND url LIKE '%/functions/v1/eventos-despachante'
                     AND headers ->> 'x-cron-secret' = repeat('a', 32) AND headers ->> 'apikey' = 'chave-de-teste') <> 1 THEN
    RAISE EXCEPTION 'FALHOU: despachante nao chamou a edge com a entrega pendente vencida';
  END IF;
  -- Entrega "erro" com proxima tentativa no futuro e "enviando" recente: nao chama.
  UPDATE public.outbox_entregas SET status = 'erro', proxima_tentativa_em = now() + interval '10 minutes' WHERE evento_id = v_ev;
  IF public.eventos_invoke_despachante() IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: chamou com nova tentativa no futuro'; END IF;
  UPDATE public.outbox_entregas SET status = 'enviando', reservado_em = now() WHERE evento_id = v_ev;
  IF public.eventos_invoke_despachante() IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: chamou com envio reservado recente'; END IF;
  -- Envio reservado ha mais de 5 minutos (travado): chama.
  UPDATE public.outbox_entregas SET reservado_em = now() - interval '10 minutes' WHERE evento_id = v_ev;
  IF public.eventos_invoke_despachante() IS NULL THEN RAISE EXCEPTION 'FALHOU: nao retomou envio travado ha 10 min'; END IF;
  -- Entregue/morto: nao chama.
  UPDATE public.outbox_entregas SET status = 'entregue' WHERE evento_id = v_ev;
  IF public.eventos_invoke_despachante() IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: chamou com entrega ja entregue'; END IF;
  -- Job no pg_cron: um so, de minuto em minuto.
  IF (SELECT count(*) FROM cron.job WHERE jobname = 'promo-eventos-despachante-1min' AND schedule = '* * * * *'
         AND command = 'select public.eventos_invoke_despachante()') <> 1 THEN
    RAISE EXCEPTION 'FALHOU: job do despachante ausente ou duplicado';
  END IF;
  DELETE FROM net.http_chamadas;
  DELETE FROM vault.secrets WHERE name IN ('promo_eventos_cron_secret', 'dispatcher_key');
  DELETE FROM public.outbox_entregas; DELETE FROM public.outbox;
  RAISE NOTICE 'ok: C2 despachante (sem destino, sem segredo, segredo curto, sem entrega, sem chave, vencida, recente, travada, entregue)';
END $t$;
\echo 'C2FIM'
-- =============================================================================
-- C3: leitura fechada e visoes por papel (026100)
-- =============================================================================
\echo 'C3INICIO'
DO $t$
DECLARE
  v_uuid uuid;
  v_papel text;
  v_qtd integer;
  v_fone text;
  v_erro text;
  v_falhou boolean;
  v_bloqueado boolean;
  v_nome text;
BEGIN
  SET LOCAL client_min_messages = warning;
  IF has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT') THEN RAISE EXCEPTION 'FALHOU: lalamove_stops com SELECT de tabela'; END IF;
  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN RAISE EXCEPTION 'FALHOU: contact_phone legivel na tabela'; END IF;
  IF NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_name', 'SELECT')
     OR NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'remarks', 'SELECT')
     OR NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'address', 'SELECT') THEN
    RAISE EXCEPTION 'FALHOU: coluna da tela de paradas ficou fechada';
  END IF;
  IF has_table_privilege('authenticated', 'public.lalamove_orders', 'SELECT') OR has_table_privilege('authenticated', 'public.drivers', 'SELECT') THEN
    RAISE EXCEPTION 'FALHOU: orders/drivers legivel inteiro por authenticated';
  END IF;
  IF has_table_privilege('anon', 'public.lalamove_orders', 'SELECT') OR has_table_privilege('anon', 'public.drivers', 'SELECT')
     OR has_table_privilege('anon', 'public.lalamove_stops', 'SELECT') OR has_column_privilege('anon', 'public.lalamove_stops', 'contact_name', 'SELECT') THEN
    RAISE EXCEPTION 'FALHOU: anon le tabela de pedido, motorista ou parada';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.orders_safe_view', 'SELECT') THEN RAISE EXCEPTION 'FALHOU: orders_safe_view sem leitura'; END IF;
  IF (SELECT count(*) FROM pg_attribute WHERE attrelid = 'public.orders_safe_view'::regclass AND attnum > 0 AND NOT attisdropped) <> 35 THEN
    RAISE EXCEPTION 'FALHOU: orders_safe_view nao tem as 35 colunas';
  END IF;
  IF pg_get_viewdef('public.orders_safe_view'::regclass) NOT LIKE '%***RESTRITO***%' THEN
    RAISE EXCEPTION 'FALHOU: orders_safe_view sem mascara';
  END IF;
  IF coalesce(array_to_string((SELECT reloptions FROM pg_class WHERE oid = 'public.orders_safe_view'::regclass), ','), '') NOT LIKE '%security_invoker=false%' THEN
    RAISE EXCEPTION 'FALHOU: orders_safe_view sem security_invoker=false';
  END IF;
  INSERT INTO public.lalamove_stops (order_id, stop_index, address, contact_name, contact_phone, remarks) VALUES
    ('00000000-0000-0000-0000-0000000000a1', 0, 'Rua A', 'Fulano', '+5511911112222', 'cuidado'),
    ('00000000-0000-0000-0000-0000000000a1', 1, 'Rua B', 'Beltrana', NULL, NULL);

  -- Um usuario por papel.
  FOREACH v_papel IN ARRAY ARRAY['admin', 'manager', 'operator', 'viewer'] LOOP
    v_uuid := gen_random_uuid();
    INSERT INTO public.user_roles (user_id, role) VALUES (v_uuid, v_papel::public.app_role);
    PERFORM set_config('request.jwt.claim.sub', v_uuid::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uuid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    -- Medido dentro de subtransacao com SET LOCAL ROLE: o papel volta ao sair do bloco.
    v_qtd := NULL; v_fone := NULL; v_nome := NULL;
    v_falhou := false; v_erro := NULL;
    BEGIN
      SET LOCAL ROLE authenticated;
      BEGIN
        SELECT count(*), min(customer_phone), min(customer_name) INTO v_qtd, v_fone, v_nome FROM public.orders_safe_view;
      EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM;
      END;
      RESET ROLE;
    EXCEPTION WHEN others THEN v_falhou := true; v_erro := SQLERRM;
    END;
    IF v_falhou THEN RAISE EXCEPTION 'FALHOU: % nao leu orders_safe_view: %', v_papel, v_erro; END IF;
    IF v_qtd <> 4 THEN RAISE EXCEPTION 'FALHOU: % viu % pedidos (esperado 4)', v_papel, v_qtd; END IF;
    IF v_papel IN ('admin', 'manager') AND v_fone NOT LIKE '+55%' THEN
      RAISE EXCEPTION 'FALHOU: % deveria ver o telefone real, viu %', v_papel, v_fone;
    END IF;
    IF v_papel IN ('operator', 'viewer') AND v_fone <> '***RESTRITO***' THEN
      RAISE EXCEPTION 'FALHOU: % deveria ver mascara, viu %', v_papel, v_fone;
    END IF;
    IF v_nome NOT LIKE '%Cliente%' THEN RAISE EXCEPTION 'FALHOU: % nao viu o nome do cliente (%)', v_papel, v_nome; END IF;
    -- A visao de paradas tambem passa por papel.
    v_fone := NULL;
    v_falhou := false; v_erro := NULL;
    BEGIN
      SET LOCAL ROLE authenticated;
      BEGIN
        SELECT min(contact_phone) INTO v_fone FROM public.lalamove_stops_operator_view;
      EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM;
      END;
      RESET ROLE;
    EXCEPTION WHEN others THEN v_falhou := true; v_erro := SQLERRM;
    END;
    IF v_falhou THEN RAISE EXCEPTION 'FALHOU: % nao leu lalamove_stops_operator_view: %', v_papel, v_erro; END IF;
    IF (v_papel IN ('admin', 'manager') AND v_fone <> '+5511911112222') OR (v_papel IN ('operator', 'viewer') AND v_fone <> '***RESTRITO***') THEN
      RAISE EXCEPTION 'FALHOU: % viu telefone de parada %', v_papel, v_fone;
    END IF;
  END LOOP;

  -- Logado sem papel: 0 linhas nas duas visoes de pedido/parada.
  v_uuid := gen_random_uuid();
  PERFORM set_config('request.jwt.claim.sub', v_uuid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uuid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    SELECT count(*) INTO v_qtd FROM public.orders_safe_view;
    RESET ROLE;
  EXCEPTION WHEN others THEN RESET ROLE; v_qtd := -1;
  END;
  IF v_qtd <> 0 THEN RAISE EXCEPTION 'FALHOU: sem papel viu % pedidos', v_qtd; END IF;
  SET LOCAL ROLE authenticated;
  BEGIN
    SELECT count(*) INTO v_qtd FROM public.lalamove_stops_operator_view;
    RESET ROLE;
  EXCEPTION WHEN others THEN RESET ROLE; v_qtd := -1;
  END;
  IF v_qtd <> 0 THEN RAISE EXCEPTION 'FALHOU: sem papel viu % paradas', v_qtd; END IF;

  -- anon: permission denied nas tres visoes.
  FOREACH v_papel IN ARRAY ARRAY['orders_safe_view', 'lalamove_stops_operator_view', 'promo_corridas_a_vincular'] LOOP
    v_bloqueado := false;
    BEGIN
      SET LOCAL ROLE anon;
      EXECUTE format('SELECT count(*) FROM public.%I', v_papel);
      RESET ROLE;
    EXCEPTION WHEN insufficient_privilege THEN v_bloqueado := true;
    END;
    RESET ROLE;
    IF NOT v_bloqueado THEN RAISE EXCEPTION 'FALHOU: anon leu %', v_papel; END IF;
  END LOOP;

  RAISE NOTICE 'ok: C3 stops sem SELECT de tabela, visoes mascaradas por papel, sem papel 0 linhas, anon recusado';
END $t$;
\echo 'C3FIM'

-- =============================================================================
-- C4: processador da inbox deixa rastro; reprocessar com dado corrigido resolve
-- =============================================================================
\echo 'C4INICIO'
DO $t$
DECLARE
  v_ev uuid := gen_random_uuid();
  v_ok uuid := gen_random_uuid();
  v_motivo text;
  v_erro text;
  v_tent integer;
  v_res timestamptz;
  v_proc timestamptz;
BEGIN
  SET LOCAL client_min_messages = warning;
  -- Invalido: sem paradas.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados)
  VALUES (v_ev, 'corrida.solicitada', 'loggi', '{"loggi_corrida_id":"U1"}', '{"tipo":"coleta","paradas":[]}');
  SELECT processado_em, motivo INTO v_proc, v_motivo FROM public.evento_inbox WHERE evento_id = v_ev;
  IF v_proc IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: evento invalido ficou processado'; END IF;
  SELECT erro, tentativas, resolvido_em INTO v_erro, v_tent, v_res FROM public.evento_inbox_erros WHERE evento_id = v_ev;
  IF v_erro IS DISTINCT FROM 'corrida_sem_paradas: corrida U1 precisa de coleta e entrega' OR v_tent <> 1 OR v_res IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: erro do evento invalido: %/%/%', v_erro, v_tent, v_res;
  END IF;
  IF (SELECT criada_por <> 'evento' OR pedida_pelo_evento IS DISTINCT FROM v_ev OR ultimo_erro IS DISTINCT FROM v_erro OR lalamove_order_id IS NOT NULL
        FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'U1') THEN
    RAISE EXCEPTION 'FALHOU: corrida U1 nao registrou o erro do evento';
  END IF;
  -- Reprocessar sem corrigir: tenta de novo e o contador sobe.
  IF NOT public.eventos_reprocessar_entrada(v_ev) THEN RAISE EXCEPTION 'FALHOU: reprocessar evento existente devolveu false'; END IF;
  SELECT tentativas INTO v_tent FROM public.evento_inbox_erros WHERE evento_id = v_ev;
  IF v_tent <> 2 THEN RAISE EXCEPTION 'FALHOU: tentativas deveria ser 2, e %', v_tent; END IF;
  -- Corrige o dado e reprocessa: processa e fecha o erro.
  UPDATE public.evento_inbox SET dados = '{"tipo":"coleta","valor_maximo":150,"paradas":[{"papel":"coleta"},{"papel":"entrega"}]}' WHERE evento_id = v_ev;
  IF NOT public.eventos_reprocessar_entrada(v_ev) THEN RAISE EXCEPTION 'FALHOU: reprocessar corrigido devolveu false'; END IF;
  SELECT processado_em INTO v_proc FROM public.evento_inbox WHERE evento_id = v_ev;
  SELECT resolvido_em INTO v_res FROM public.evento_inbox_erros WHERE evento_id = v_ev;
  IF v_proc IS NULL OR v_res IS NULL THEN RAISE EXCEPTION 'FALHOU: evento corrigido nao processou (proc=%, resolvido=%)', v_proc, v_res; END IF;
  IF (SELECT valor_maximo FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'U1') <> 150 THEN
    RAISE EXCEPTION 'FALHOU: U1 nao gravou o teto depois de corrigido';
  END IF;
  -- Valido direto na entrada: processa, sem erro.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados)
  VALUES (v_ok, 'corrida.solicitada', 'loggi', '{"loggi_corrida_id":"U2"}', '{"tipo":"entrega","valor_maximo":"250.50","paradas":[{},{}]}');
  IF (SELECT processado_em FROM public.evento_inbox WHERE evento_id = v_ok) IS NULL THEN RAISE EXCEPTION 'FALHOU: evento valido nao processou'; END IF;
  IF EXISTS (SELECT 1 FROM public.evento_inbox_erros WHERE evento_id = v_ok) THEN RAISE EXCEPTION 'FALHOU: evento valido gerou erro'; END IF;
  IF (SELECT valor_maximo FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'U2') <> 250.50 THEN
    RAISE EXCEPTION 'FALHOU: U2 sem teto 250.50';
  END IF;
  -- Sem id no evento: nada de corrida criada, erro registrado na inbox.
  v_ok := gen_random_uuid();
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados) VALUES (v_ok, 'corrida.solicitada', 'loggi', '{}', '{"paradas":[{},{}]}');
  SELECT erro INTO v_erro FROM public.evento_inbox_erros WHERE evento_id = v_ok;
  IF v_erro IS DISTINCT FROM 'corrida_sem_id: corrida.solicitada sem loggi_corrida_id' THEN RAISE EXCEPTION 'FALHOU: sem id gravou %', v_erro; END IF;
  IF (SELECT processado_em FROM public.evento_inbox WHERE evento_id = v_ok) IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: sem id ficou processado'; END IF;
  IF public.eventos_reprocessar_entrada(gen_random_uuid()) THEN RAISE EXCEPTION 'FALHOU: reprocessar evento inexistente devolveu true'; END IF;
  -- Tipo de outro sistema: sem tratador, motivo gravado, sem processado_em.
  v_ok := gen_random_uuid();
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados) VALUES (v_ok, 'pedido.desconhecido', 'x', '{}', '{}');
  SELECT processado_em, motivo INTO v_proc, v_motivo FROM public.evento_inbox WHERE evento_id = v_ok;
  IF v_proc IS NOT NULL OR v_motivo IS DISTINCT FROM 'sem_tratador' THEN
    RAISE EXCEPTION 'FALHOU: tipo desconhecido: proc=% motivo=%', v_proc, v_motivo;
  END IF;
  IF public.eventos_tratador_do_sistema(gen_random_uuid()) IS DISTINCT FROM '{"sem_tratador": true}'::jsonb THEN
    RAISE EXCEPTION 'FALHOU: tratador de evento inexistente';
  END IF;
  RAISE NOTICE 'ok: C4 processador registra falha, reprocessar incrementa e resolve, tipo sem tratador';
END $t$;
\echo 'C4FIM'

-- =============================================================================
-- C6: valor_maximo e tipo
-- =============================================================================
\echo 'C6INICIO'
DO $t$
DECLARE
  v_caso text;
  v_erro text;
  v_falhou boolean;
  v_ret text;
BEGIN
  SET LOCAL client_min_messages = warning;
  FOREACH v_caso IN ARRAY ARRAY['150,00', 'abc'] LOOP
    v_falhou := false;
    BEGIN
      PERFORM public.promo_corrida_do_loggi_receber('{"loggi_corrida_id":"V1"}',
        jsonb_build_object('paradas', jsonb_build_array(jsonb_build_object(), jsonb_build_object()), 'valor_maximo', v_caso));
    EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM;
    END;
    IF NOT v_falhou OR v_erro <> format('corrida_valor_ilegivel: corrida V1 recebeu valor_maximo %s', v_caso) THEN
      RAISE EXCEPTION 'FALHOU: valor ilegivel % aceito (%)', v_caso, v_erro;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'V1') THEN
    RAISE EXCEPTION 'FALHOU: valor ilegivel criou corrida';
  END IF;
  FOREACH v_caso IN ARRAY ARRAY['-5', '0', 'NaN'] LOOP
    v_falhou := false;
    BEGIN
      PERFORM public.promo_corrida_do_loggi_receber('{"loggi_corrida_id":"V2"}',
        jsonb_build_object('paradas', jsonb_build_array(jsonb_build_object(), jsonb_build_object()), 'valor_maximo', v_caso));
    EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM;
    END;
    IF NOT v_falhou OR v_erro NOT LIKE 'corrida_valor_invalido: corrida V2 recebeu valor_maximo %' THEN
      RAISE EXCEPTION 'FALHOU: valor invalido % aceito (%)', v_caso, v_erro;
    END IF;
  END LOOP;
  -- Sem teto (vazio/null): aceito e fica null.
  v_ret := public.promo_corrida_do_loggi_receber('{"loggi_corrida_id":"V3"}', '{"paradas":[{},{}],"valor_maximo":""}');
  IF v_ret <> 'recebida' OR (SELECT valor_maximo FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'V3') IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: teto vazio nao foi aceito como nulo';
  END IF;
  v_ret := public.promo_corrida_do_loggi_receber('{"loggi_corrida_id":"V3","loggi_entrega_id":"ENT-3"}', '{"paradas":[{},{}],"valor_maximo":150}');
  IF (SELECT valor_maximo FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'V3') <> 150
     OR (SELECT loggi_entrega_id FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'V3') <> 'ENT-3' THEN
    RAISE EXCEPTION 'FALHOU: teto numerico valido nao gravou';
  END IF;
  -- Tipo fora da lista.
  v_falhou := false;
  BEGIN
    PERFORM public.promo_corrida_do_loggi_receber('{"loggi_corrida_id":"V4"}', '{"tipo":"teletransporte","paradas":[{},{}]}');
  EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM;
  END;
  IF NOT v_falhou OR v_erro <> 'corrida_tipo_invalido: teletransporte' THEN
    RAISE EXCEPTION 'FALHOU: tipo invalido aceito (%)', v_erro;
  END IF;
  v_falhou := false;
  BEGIN
    PERFORM public.promo_corrida_do_loggi_receber('{}', '{"paradas":[{},{}]}');
  EXCEPTION WHEN OTHERS THEN v_falhou := true; v_erro := SQLERRM;
  END;
  IF NOT v_falhou OR v_erro <> 'corrida_sem_id: corrida.solicitada sem loggi_corrida_id' THEN
    RAISE EXCEPTION 'FALHOU: receber sem id (%)', v_erro;
  END IF;
  RAISE NOTICE 'ok: C6 valor ilegivel/invalido recusado, vazio aceito, numerico gravado, tipo invalido recusado';
END $t$;
\echo 'C6FIM'

-- =============================================================================
-- Grants das funcoes e da tabela; a view de corridas a vincular por papel.
-- =============================================================================
DO $t$
DECLARE
  v_sig text;
  v_papel text;
  v_uuid uuid;
  v_qtd integer;
BEGIN
  SET LOCAL client_min_messages = warning;
  FOREACH v_sig IN ARRAY ARRAY[
    'public.promo_corrida_do_loggi_receber(jsonb, jsonb, uuid)',
    'public.promo_corrida_do_loggi_vincular(text, uuid)',
    'public.promo_corrida_do_loggi_motorista(uuid)',
    'public.eventos_tratador_do_sistema(uuid)',
    'public.evento_inbox_processar(uuid, text)',
    'public.eventos_invoke_despachante()',
    'public.evento_inbox_ao_receber()',
    'public.eventos_reprocessar_entrada(uuid)'] LOOP
    IF has_function_privilege('anon', v_sig, 'EXECUTE') OR has_function_privilege('authenticated', v_sig, 'EXECUTE') THEN
      RAISE EXCEPTION 'FALHOU: anon/authenticated executa %', v_sig;
    END IF;
    IF NOT has_function_privilege('service_role', v_sig, 'EXECUTE') THEN
      RAISE EXCEPTION 'FALHOU: service_role sem EXECUTE em %', v_sig;
    END IF;
    IF (SELECT proconfig FROM pg_proc WHERE oid = v_sig::regprocedure) IS NULL THEN
      RAISE EXCEPTION 'FALHOU: % sem search_path fixo', v_sig;
    END IF;
  END LOOP;
  IF has_table_privilege('authenticated', 'public.promo_corrida_do_loggi', 'SELECT') THEN
    RAISE EXCEPTION 'FALHOU: authenticated le promo_corrida_do_loggi';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.promo_corrida_do_loggi', 'SELECT') THEN
    RAISE EXCEPTION 'FALHOU: service_role nao le promo_corrida_do_loggi';
  END IF;
  IF has_table_privilege('authenticated', 'public.evento_inbox', 'SELECT') OR has_table_privilege('authenticated', 'public.evento_inbox_erros', 'SELECT')
     OR has_table_privilege('authenticated', 'public.evento_destinos', 'SELECT') OR has_table_privilege('authenticated', 'public.outbox', 'SELECT')
     OR has_column_privilege('authenticated', 'vault.decrypted_secrets', 'decrypted_secret', 'SELECT') THEN
    RAISE EXCEPTION 'FALHOU: authenticated le fila, destinos, erros ou segredo do cofre';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.promo_corridas_a_vincular', 'SELECT') THEN
    RAISE EXCEPTION 'FALHOU: authenticated nao le promo_corridas_a_vincular';
  END IF;
  IF coalesce(array_to_string((SELECT reloptions FROM pg_class WHERE oid = 'public.promo_corridas_a_vincular'::regclass), ','), '') NOT LIKE '%security_invoker=false%' THEN
    RAISE EXCEPTION 'FALHOU: promo_corridas_a_vincular sem security_invoker=false';
  END IF;

  -- Ha corridas sem pedido (C2, U1, V3...) e vinculadas (C1, C3, C4): a visao mostra so as sem pedido
  -- para admin, manager e operator; viewer e sem papel nao ve nada.
  FOREACH v_papel IN ARRAY ARRAY['admin', 'manager', 'operator', 'viewer', 'nenhum'] LOOP
    v_uuid := gen_random_uuid();
    IF v_papel <> 'nenhum' THEN INSERT INTO public.user_roles (user_id, role) VALUES (v_uuid, v_papel::public.app_role); END IF;
    PERFORM set_config('request.jwt.claim.sub', v_uuid::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uuid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    v_qtd := -1;
    BEGIN
      SET LOCAL ROLE authenticated;
      SELECT count(*) INTO v_qtd FROM public.promo_corridas_a_vincular;
      RESET ROLE;
    EXCEPTION WHEN others THEN RAISE EXCEPTION 'FALHOU: % nao leu promo_corridas_a_vincular: %', v_papel, SQLERRM;
    END;
    IF v_papel IN ('admin', 'manager', 'operator') AND v_qtd < 1 THEN
      RAISE EXCEPTION 'FALHOU: % nao viu corridas a vincular', v_papel;
    END IF;
    IF v_papel IN ('viewer', 'nenhum') AND v_qtd <> 0 THEN
      RAISE EXCEPTION 'FALHOU: % viu % corridas a vincular', v_papel, v_qtd;
    END IF;
  END LOOP;
  -- Como o dono: nenhuma corrida vinculada aparece na fila, e a situacao e sem_pedido_lalamove.
  IF EXISTS (SELECT 1 FROM public.promo_corridas_a_vincular WHERE loggi_corrida_id IN ('C1', 'C3', 'C4') OR situacao <> 'sem_pedido_lalamove') THEN
    RAISE EXCEPTION 'FALHOU: fila mostrou corrida vinculada ou situacao errada';
  END IF;
  RAISE NOTICE 'ok: grants (so service_role executa), fila fechada, visao de corridas a vincular por papel';
END $t$;
-- =============================================================================
-- C7: tipo invalido e id longo nao derrubam o processador (registro de erro fica)
-- =============================================================================
\echo 'C7INICIO'
DO $t$
DECLARE
  v_ev uuid;
  v_id text;
  v_erro text;
  v_proc timestamptz;
  v_ret jsonb;
  v_corridas bigint;
  v_longo text := repeat('x', 201);
BEGIN
  SET LOCAL client_min_messages = warning;
  -- Tipo fora da lista: o tratador devolve falha; o processador grava o erro e
  -- nao pode ser derrubado pelo CHECK de tipo da tabela.
  v_ev := gen_random_uuid();
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados)
  VALUES (v_ev, 'corrida.solicitada', 'loggi', '{"loggi_corrida_id":"T1"}', '{"tipo":"moto","paradas":[{},{}]}');
  SELECT erro INTO v_erro FROM public.evento_inbox_erros WHERE evento_id = v_ev;
  IF v_erro IS DISTINCT FROM 'corrida_tipo_invalido: moto' THEN
    RAISE EXCEPTION 'FALHOU: tipo moto gravou erro %', v_erro;
  END IF;
  SELECT processado_em INTO v_proc FROM public.evento_inbox WHERE evento_id = v_ev;
  IF v_proc IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: tipo moto ficou processado'; END IF;
  IF (SELECT tipo FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id = 'T1') IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: tipo moto entrou na tabela de corridas';
  END IF;
  -- Reprocessar tipo invalido: sem excecao, tentativas sobe.
  IF NOT public.eventos_reprocessar_entrada(v_ev) THEN RAISE EXCEPTION 'FALHOU: reprocessar T1 devolveu false'; END IF;
  IF (SELECT tentativas FROM public.evento_inbox_erros WHERE evento_id = v_ev) <> 2 THEN
    RAISE EXCEPTION 'FALHOU: tipo moto reprocessado nao incrementou tentativas';
  END IF;
  IF (SELECT processado_em FROM public.evento_inbox WHERE evento_id = v_ev) IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: tipo moto reprocessado ficou processado';
  END IF;

  -- Id com mais de 200 caracteres: nao cria corrida, o erro fica registrado.
  v_ev := gen_random_uuid();
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados)
  VALUES (v_ev, 'corrida.solicitada', 'loggi', jsonb_build_object('loggi_corrida_id', v_longo), '{"paradas":[{},{}]}');
  SELECT erro INTO v_erro FROM public.evento_inbox_erros WHERE evento_id = v_ev;
  IF v_erro IS NULL OR position('promo_corrida_do_loggi_chave' in v_erro) = 0 THEN
    RAISE EXCEPTION 'FALHOU: id longo gravou erro %', v_erro;
  END IF;
  SELECT processado_em INTO v_proc FROM public.evento_inbox WHERE evento_id = v_ev;
  IF v_proc IS NOT NULL THEN RAISE EXCEPTION 'FALHOU: id longo ficou processado'; END IF;
  IF EXISTS (SELECT 1 FROM public.promo_corrida_do_loggi WHERE length(loggi_corrida_id) > 200) THEN
    RAISE EXCEPTION 'FALHOU: id longo entrou na tabela de corridas';
  END IF;
  -- Chama a funcao direto para garantir que nao lanca excecao.
  UPDATE public.evento_inbox SET processado_em = NULL WHERE evento_id = v_ev;
  v_ret := public.evento_inbox_processar(v_ev, NULL);
  IF v_ret IS NULL THEN RAISE EXCEPTION 'FALHOU: processar id longo devolveu null'; END IF;
  SELECT erro INTO v_erro FROM public.evento_inbox_erros WHERE evento_id = v_ev;
  IF v_erro IS NULL THEN RAISE EXCEPTION 'FALHOU: processar id longo perdeu o erro'; END IF;

  -- Id com espaco nas pontas: a tabela exige o id exatamente como veio. O
  -- processador nao pode ser derrubado e a falha do tratador fica registrada.
  v_ev := gen_random_uuid();
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados)
  VALUES (v_ev, 'corrida.solicitada', 'loggi', '{"loggi_corrida_id":" T2 "}', '{"paradas":[{},{}]}');
  SELECT erro INTO v_erro FROM public.evento_inbox_erros WHERE evento_id = v_ev;
  IF v_erro IS DISTINCT FROM 'corrida_sem_paradas: corrida  T2  precisa de coleta e entrega' THEN
    RAISE EXCEPTION 'FALHOU: id com espaco gravou erro %', v_erro;
  END IF;
  IF (SELECT processado_em FROM public.evento_inbox WHERE evento_id = v_ev) IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: id com espaco ficou processado';
  END IF;
  IF EXISTS (SELECT 1 FROM public.promo_corrida_do_loggi WHERE loggi_corrida_id <> btrim(loggi_corrida_id)) THEN
    RAISE EXCEPTION 'FALHOU: id com espaco entrou na tabela de corridas';
  END IF;
  v_ret := public.evento_inbox_processar(v_ev, NULL);
  IF v_ret IS NULL THEN RAISE EXCEPTION 'FALHOU: processar id com espaco devolveu null'; END IF;
  SELECT erro INTO v_erro FROM public.evento_inbox_erros WHERE evento_id = v_ev;
  IF v_erro IS NULL THEN RAISE EXCEPTION 'FALHOU: processar id com espaco perdeu o erro'; END IF;

  -- Corrida ja gravada e evento com dado invalido: a atualizacao do ultimo_erro
  -- (ON CONFLICT sobre linha que ja existe) nao pode derrubar o processador.
  v_ev := gen_random_uuid();
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados)
  VALUES (v_ev, 'corrida.solicitada', 'loggi', '{"loggi_corrida_id":"C1"}', '{"tipo":"moto","paradas":[{},{}]}');
  UPDATE public.evento_inbox SET processado_em = NULL WHERE evento_id = v_ev;
  v_ret := public.evento_inbox_processar(v_ev, NULL);
  IF v_ret IS NULL THEN RAISE EXCEPTION 'FALHOU: processar corrida existente devolveu null'; END IF;
  SELECT erro INTO v_erro FROM public.evento_inbox_erros WHERE evento_id = v_ev;
  IF v_erro IS DISTINCT FROM 'corrida_tipo_invalido: moto' THEN
    RAISE EXCEPTION 'FALHOU: corrida existente gravou erro %', v_erro;
  END IF;
  RAISE NOTICE 'ok: C7 tipo invalido, id longo, id com espaco e corrida existente registram falha sem derrubar o processador';
END $t$;
\echo 'C7FIM'
