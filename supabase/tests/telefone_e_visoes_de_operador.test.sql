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

-- A volta devolve o que a subida tirou. O `\ir` resolve pelo CWD do psql, e o `docker exec` de dentro do
-- run_sql nao herda o `cd`: por isso o run.sh passa o caminho absoluto do rollback em `fila_volta`.
\ir :fila_volta

DO $$
BEGIN
  IF NOT has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT') THEN
    RAISE EXCEPTION 'a volta nao devolveu o SELECT da tabela lalamove_stops';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.oid = 'public.orders_safe_view'::regclass
                   AND coalesce(array_to_string(c.reloptions, ','), '') LIKE '%security_invoker=true%') THEN
    RAISE EXCEPTION 'a volta nao devolveu orders_safe_view a security_invoker = true';
  END IF;
  RAISE NOTICE 'OK: volta da 20270110023000 devolve o estado anterior';
END
$$;
