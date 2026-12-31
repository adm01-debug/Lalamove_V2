\set ON_ERROR_STOP on
\echo 'telefone/visoes de operador: nada de telefone ou conteudo bruto na mao de quem nao deve'

DO $$
DECLARE
  falhas text := '';
BEGIN
  -- A tela le pela visao: se o SELECT da tabela voltar, o telefone volta cru.
  IF has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT') THEN
    falhas := falhas || ' lalamove_stops com SELECT de tabela;';
  END IF;
  IF has_column_privilege('authenticated', 'public.lalamove_stops_operator_view', 'contact_phone', 'SELECT') IS FALSE THEN
    falhas := falhas || ' lalamove_stops_operator_view sem contact_phone;';
  END IF;
  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN
    falhas := falhas || ' contact_phone legivel na tabela;';
  END IF;
  IF has_table_privilege('authenticated', 'public.lalamove_orders', 'SELECT') THEN
    falhas := falhas || ' lalamove_orders com SELECT de tabela;';
  END IF;
  IF has_table_privilege('authenticated', 'public.drivers', 'SELECT') THEN
    falhas := falhas || ' drivers com SELECT de tabela;';
  END IF;

  -- Conteudo bruto do evento e da troca de pedido: so o servidor.
  IF has_column_privilege('authenticated', 'public.order_geo_events', 'payload', 'SELECT') THEN
    falhas := falhas || ' payload do evento legivel;';
  END IF;
  IF has_column_privilege('authenticated', 'public.lalamove_order_replacements', 'raw_payload', 'SELECT') THEN
    falhas := falhas || ' raw_payload legivel;';
  END IF;

  -- Visoes: leem pelo dono da visao, senao o operador toma permission denied na tabela.
  IF EXISTS (SELECT 1 FROM pg_class c
              WHERE c.oid IN ('public.orders_safe_view'::regclass, 'public.orders_operator_view'::regclass)
                AND coalesce(array_to_string(c.reloptions, ','), '') NOT LIKE '%security_invoker=false%') THEN
    falhas := falhas || ' visao de pedido nao le pelo dono;';
  END IF;

  -- Evento de localizacao deixou de ser leitura de qualquer um logado: precisa de papel.
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'order_geo_events' AND policyname = 'order_geo_events_read'
                    AND qual LIKE '%has_role%') THEN
    falhas := falhas || ' evento de localizacao sem papel;';
  END IF;
  -- Configuracao de alerta: a tabela fica fechada e a leitura passa pela visao com papel (0121000 + 0123000).
  IF has_table_privilege('authenticated', 'public.alert_configurations', 'SELECT') THEN
    falhas := falhas || ' alert_configurations com SELECT de tabela;';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.alert_configurations_operator_view', 'SELECT') THEN
    falhas := falhas || ' alert_configurations_operator_view sem leitura;';
  END IF;
  IF pg_get_viewdef('public.alert_configurations_operator_view'::regclass) !~* 'has_role' THEN
    falhas := falhas || ' visao de configuracao sem papel;';
  END IF;

  IF falhas <> '' THEN
    RAISE EXCEPTION 'falhou:%', falhas;
  END IF;
  -- 0124000: o aviso enviado sai da tabela e passa pela visao, que mascara texto de erro e json.
  IF has_table_privilege('authenticated', 'public.alerts_sent', 'SELECT') THEN
    falhas := falhas || ' alerts_sent com SELECT de tabela;';
  END IF;
  IF has_column_privilege('authenticated', 'public.alerts_sent_operator_view', 'error_message', 'SELECT') IS FALSE THEN
    falhas := falhas || ' alerts_sent_operator_view sem error_message;';
  END IF;
  IF NOT has_function_privilege('anon', 'public.mascarar_telefones_json(jsonb)', 'EXECUTE') IS FALSE THEN
    falhas := falhas || ' anon executa a mascara de json;';
  END IF;
  RAISE NOTICE 'OK: stops, pedidos, drivers, evento e troca de pedido sem dado cru para quem consulta';
END
$$;

-- Recado do mural 9881: tirar todo o SELECT de alert_configurations quebrava a escrita. O PostgREST
-- traduz `.update().select('id')` / `.delete().select('id')` em RETURNING id, e RETURNING exige leitura
-- da coluna devolvida: editar e excluir davam permission denied, ate para administrador. Aqui grava,
-- edita e exclui de verdade, um caso por papel, com a leitura da tabela fechada.
DO $$
DECLARE
  v_antes constant uuid := '00000000-0000-0000-0000-000000000001';
  v_admin constant uuid := '00000000-0000-0000-0000-0000000000a1';
  v_operador constant uuid := '00000000-0000-0000-0000-0000000000b1';
  v_linhas integer;
  v_id uuid;
BEGIN
  INSERT INTO public.user_roles (user_id, role) VALUES (v_admin, 'admin'), (v_operador, 'operator')
  ON CONFLICT DO NOTHING;

  -- Como logado sem papel (o caso que o conferente reprovou): nao edita nem exclui.
  PERFORM set_config('request.jwt.claim.sub', v_antes::text, false);
  INSERT INTO public.alert_configurations (created_by, alert_type, channel, name)
  VALUES (v_antes, 'NO_DRIVER', 'sistemas', 'para_tentar');
  SET LOCAL ROLE authenticated;
  UPDATE public.alert_configurations SET name = 'x' WHERE alert_type = 'NO_DRIVER'
  RETURNING id INTO v_id;
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 0 THEN
    RAISE EXCEPTION 'um usuario logado sem papel editou configuracao de alerta (% linhas)', v_linhas;
  END IF;
  DELETE FROM public.alert_configurations WHERE alert_type = 'NO_DRIVER'
  RETURNING id INTO v_id;
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  RESET ROLE;
  IF v_linhas <> 0 THEN
    RAISE EXCEPTION 'um usuario logado sem papel excluiu configuracao de alerta (% linhas)', v_linhas;
  END IF;

  -- Administrador: cria, edita e exclui, sempre com retorno de coluna liberada.
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, false);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.alert_configurations (created_by, alert_type, channel, name, config)
  VALUES (v_admin, 'NO_DRIVER', 'email', 'criada', '{"x":1}'::jsonb)
  RETURNING id INTO v_id;
  UPDATE public.alert_configurations SET name = 'editada' WHERE name = 'criada'
  RETURNING id INTO v_id;
  RESET ROLE;

  -- Le a config pela visao (a tabela fechou `config`) e confirma a edicao.
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_linhas FROM public.alert_configurations_operator_view WHERE name IN ('criada', 'editada');
  RESET ROLE;
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'a visao de configuracao nao viu a linha criada';
  END IF;

  SET LOCAL ROLE authenticated;
  -- O nome muda na edicao: apagar pelo nome criado provaria so que nada foi editado.
  DELETE FROM public.alert_configurations
   WHERE alert_type = 'NO_DRIVER' AND name = 'editada'
  RETURNING id INTO v_id;
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  RESET ROLE;
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'o administrador nao conseguiu excluir: % linhas', v_linhas;
  END IF;

  -- Operador: a policy de escrita continua barrando; o que muda e a coluna config, que segue fechada.
  INSERT INTO public.alert_configurations (created_by, alert_type, channel, name)
  VALUES (v_admin, 'NO_DRIVER', 'in_app', 'para_tentar');
  PERFORM set_config('request.jwt.claim.sub', v_operador::text, false);
  SET LOCAL ROLE authenticated;
  UPDATE public.alert_configurations SET name = 'x' WHERE alert_type = 'NO_DRIVER'
  RETURNING id INTO v_id;
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  RESET ROLE;
  IF v_linhas <> 0 THEN
    RAISE EXCEPTION 'o operador conseguiu editar configuracao de alerta (% linhas)', v_linhas;
  END IF;
  PERFORM set_config('request.jwt.claim.sub', v_antes::text, false);
  DELETE FROM public.alert_configurations WHERE alert_type = 'NO_DRIVER';

  RAISE NOTICE 'OK: configuracao de alerta grava, edita e exclui por papel';
END
$$;

-- 0125000: o texto livre das observacoes (`notes`, `blacklist_reason`, `internal_notes`) e o `metadata`
-- do pedido tambem carregam telefone digitado. A tela nao le a tabela: le `drivers_safe_view` e
-- `orders_operator_view`. Aqui um motorista e um pedido sao gravados com telefone nessas colunas e lidos
-- pela visao, um caso por papel, como usuario logado (`SET LOCAL ROLE authenticated`).
DO $$
DECLARE
  v_admin constant uuid := '00000000-0000-0000-0000-0000000000a1';
  v_gerente constant uuid := '00000000-0000-0000-0000-0000000000c1';
  v_operador constant uuid := '00000000-0000-0000-0000-0000000000b1';
  v_leitor constant uuid := '00000000-0000-0000-0000-0000000000d1';
  v_sem_papel constant uuid := '00000000-0000-0000-0000-0000000000e1';
  v_motorista uuid;
  v_pedido uuid;
  v_uuid uuid;
  r record;
  v_linhas integer;
BEGIN
  IF to_regprocedure('public.mascarar_telefones_json(jsonb)') IS NULL THEN
    RAISE NOTICE 'pulado: harness sem mascarar_telefones_json (0125000 testa a mascarada)';
    RETURN;
  END IF;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin, 'admin'), (v_gerente, 'manager'), (v_operador, 'operator'), (v_leitor, 'viewer')
  ON CONFLICT DO NOTHING;
  INSERT INTO public.drivers (name, phone, notes, blacklist_reason, status)
  VALUES ('Motorista Teste', '1198765-4321', 'ligar 11 98765-4321 antes de sair', 'telefone 98765-4321', 'active')
  RETURNING id INTO v_motorista;
  INSERT INTO public.lalamove_orders (lalamove_id, pickup_address, delivery_address, customer_name, customer_phone,
    internal_notes, metadata, status, vehicle_type, scheduled_at, total_cost, currency, is_urgent)
  VALUES ('TESTE-TELEFONE-0125000', 'Rua A', 'Rua B', 'Cliente Teste', '1198765-4321',
    'cliente 11 98765-4321', '{"phone":"11 98765-4321","contato":{"celular":"98765-4321"},"obs":"sem telefone"}'::jsonb,
    'pending', 'motorcycle', now(), 10, 'BRL', false)
  RETURNING id INTO v_pedido;

  -- Admin e gerente continuam vendo o texto como foi digitado (a tela de edicao do motorista depende disso).
  FOREACH v_uuid IN ARRAY ARRAY[v_admin, v_gerente] LOOP
    PERFORM set_config('request.jwt.claim.sub', v_uuid::text, false);
    SET LOCAL ROLE authenticated;
    SELECT d.notes, d.blacklist_reason, d.phone INTO r FROM public.drivers_safe_view d WHERE d.id = v_motorista;
    IF r.notes IS DISTINCT FROM 'ligar 11 98765-4321 antes de sair' OR r.blacklist_reason IS DISTINCT FROM 'telefone 98765-4321'
       OR r.phone IS DISTINCT FROM '1198765-4321' THEN
      RAISE EXCEPTION 'admin/gerente (%) deveria ver o texto cru do motorista: %, %, %', v_uuid, r.notes, r.blacklist_reason, r.phone;
    END IF;
    SELECT o.internal_notes, o.metadata, o.customer_phone INTO r FROM public.orders_operator_view o WHERE o.id = v_pedido;
    IF r.internal_notes IS DISTINCT FROM 'cliente 11 98765-4321' OR r.customer_phone IS DISTINCT FROM '1198765-4321'
       OR r.metadata->>'phone' IS DISTINCT FROM '11 98765-4321' THEN
      RAISE EXCEPTION 'admin/gerente (%) deveria ver o texto cru do pedido: %, %, %', v_uuid, r.internal_notes, r.customer_phone, r.metadata;
    END IF;
    RESET ROLE;
  END LOOP;

  -- Operador e leitor: o telefone some de todo campo de texto que a visao entrega.
  FOREACH v_uuid IN ARRAY ARRAY[v_operador, v_leitor] LOOP
    PERFORM set_config('request.jwt.claim.sub', v_uuid::text, false);
    SET LOCAL ROLE authenticated;
    SELECT d.notes, d.blacklist_reason, d.phone INTO r FROM public.drivers_safe_view d WHERE d.id = v_motorista;
    IF r.notes IS NULL OR r.notes !~ '\*\*\*RESTRITO\*\*\*' OR r.notes ~ '[0-9]{4,}' THEN
      RAISE EXCEPTION 'operador/leitor (%) le o telefone nas observacoes do motorista: %', v_uuid, r.notes;
    END IF;
    IF r.blacklist_reason IS NULL OR r.blacklist_reason !~ '\*\*\*RESTRITO\*\*\*' OR r.blacklist_reason ~ '[0-9]{4,}' THEN
      RAISE EXCEPTION 'operador/leitor (%) le o telefone no motivo de bloqueio: %', v_uuid, r.blacklist_reason;
    END IF;
    IF r.phone IS DISTINCT FROM '***RESTRITO***' THEN
      RAISE EXCEPTION 'operador/leitor (%) le o telefone do motorista: %', v_uuid, r.phone;
    END IF;
    SELECT o.internal_notes, o.metadata, o.customer_phone INTO r FROM public.orders_operator_view o WHERE o.id = v_pedido;
    IF r.internal_notes IS NULL OR r.internal_notes !~ '\*\*\*RESTRITO\*\*\*' OR r.internal_notes ~ '[0-9]{4,}' THEN
      RAISE EXCEPTION 'operador/leitor (%) le o telefone na observacao interna: %', v_uuid, r.internal_notes;
    END IF;
    IF r.customer_phone IS DISTINCT FROM '***RESTRITO***' THEN
      RAISE EXCEPTION 'operador/leitor (%) le o telefone do cliente: %', v_uuid, r.customer_phone;
    END IF;
    IF r.metadata->>'phone' IS DISTINCT FROM '***RESTRITO***' OR r.metadata->'contato'->>'celular' IS DISTINCT FROM '***RESTRITO***' THEN
      RAISE EXCEPTION 'operador/leitor (%) le o telefone no metadata: %', v_uuid, r.metadata;
    END IF;
    IF r.metadata->>'obs' IS DISTINCT FROM 'sem telefone' THEN
      RAISE EXCEPTION 'operador/leitor (%) perdeu o metadata sem telefone: %', v_uuid, r.metadata;
    END IF;
    RESET ROLE;
  END LOOP;

  -- Sem papel: nenhuma linha, nem a sem telefone.
  PERFORM set_config('request.jwt.claim.sub', v_sem_papel::text, false);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_linhas FROM public.drivers_safe_view d WHERE d.id = v_motorista;
  IF v_linhas <> 0 THEN RAISE EXCEPTION 'sem papel le % motorista(s)', v_linhas; END IF;
  SELECT count(*) INTO v_linhas FROM public.orders_operator_view o WHERE o.id = v_pedido;
  IF v_linhas <> 0 THEN RAISE EXCEPTION 'sem papel le % pedido(s)', v_linhas; END IF;
  RESET ROLE;

  DELETE FROM public.lalamove_orders WHERE id = v_pedido;
  DELETE FROM public.drivers WHERE id = v_motorista;
  RAISE NOTICE 'OK: observacoes e metadata das visoes mascarados para operador e leitor, crus para admin e gerente';
END
$$;

-- A volta devolve o que a subida tirou. O `\ir` resolve pelo CWD do psql, e o `docker exec` de dentro do
-- run_sql nao herda o `cd`: por isso o run.sh passa o caminho absoluto do rollback em `fila_volta`.
\ir :fila_volta

DO $$
BEGIN
  -- A volta reabre coluna a coluna (o SELECT de tabela reabriria `contact_phone`).
  IF NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'id', 'SELECT') THEN
    RAISE EXCEPTION 'a volta nao devolveu a leitura de lalamove_stops';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.oid = 'public.orders_safe_view'::regclass
                   AND coalesce(array_to_string(c.reloptions, ','), '') LIKE '%security_invoker=false%') THEN
    RAISE EXCEPTION 'orders_safe_view ficou em security_invoker = true: a tela de pedidos pararia';
  END IF;
  RAISE NOTICE 'OK: volta da 20270110023000 devolve o estado anterior';
END
$$;
