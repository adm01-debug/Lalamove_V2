-- Telefone por papel (20270110017000): a prova por papel, medida no banco.
--
-- Para cada papel, tres perguntas:
--   1. o telefone sai da TABELA?  (tem de ser negado)
--   2. o telefone sai da VISAO?   (inteiro so para admin e gerente; os outros recebem ***RESTRITO***)
--   3. quem nao tem papel le alguma linha?  (tem de ser 0)
--
-- O papel vem de verdade: `SET LOCAL ROLE authenticated` e `request.jwt.claims` com o id de um usuario de
-- `user_roles`. Roda no banco de ensaio, depois das migrations.
\set ON_ERROR_STOP on

-- Usuarios de teste, um por papel.
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-00000a000001', 'admin'),
  ('00000000-0000-0000-0000-00000a000002', 'manager'),
  ('00000000-0000-0000-0000-00000a000003', 'operator'),
  ('00000000-0000-0000-0000-00000a000004', 'viewer')
ON CONFLICT DO NOTHING;

-- Fixture: service_role escreve, porque a escrita com papel nao e o assunto aqui.
SET ROLE service_role;
INSERT INTO public.drivers (id, name, phone)
VALUES ('00000000-0000-0000-0000-00000000d001', 'Motorista Teste', '+5541900000002')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lalamove_orders (id, lalamove_id, status, customer_phone, customer_name, driver_phone, pickup_contact_phone, pickup_address, delivery_address)
VALUES ('00000000-0000-0000-0000-00000000a001', 'TESTE-TELEFONE-1', 'PENDING', '+5541900000001', 'Cliente', '+5541900000002', '+5541900000003', 'Rua A, 1', 'Rua B, 2')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lalamove_stops (order_id, stop_index, contact_name, contact_phone, address)
SELECT '00000000-0000-0000-0000-00000000a001', 0, 'Portaria', '+5541900000003', 'Rua A, 1'
WHERE NOT EXISTS (SELECT 1 FROM public.lalamove_stops WHERE order_id = '00000000-0000-0000-0000-00000000a001');

INSERT INTO public.notification_messages (order_id, event, role, direction, channel, recipient_phone, body_preview)
SELECT '00000000-0000-0000-0000-00000000a001', 'entrega', 'internal', 'outbound', 'whatsapp', '+5541900000001', 'Ola, entrega hoje'
WHERE NOT EXISTS (SELECT 1 FROM public.notification_messages WHERE order_id = '00000000-0000-0000-0000-00000000a001');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 1. Catalogo: nada de telefone legivel pela tabela, nada de SELECT de tabela nas tres tabelas
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  par record;
  tabela text;
BEGIN
  FOR par IN SELECT * FROM (VALUES
      ('lalamove_stops',        'contact_phone'),
      ('lalamove_orders',       'customer_phone'),
      ('lalamove_orders',       'driver_phone'),
      ('lalamove_orders',       'pickup_contact_phone'),
      ('drivers',               'phone'),
      ('notification_messages', 'recipient_phone')
    ) AS t(tabela, coluna)
  LOOP
    IF has_column_privilege('authenticated', 'public.' || par.tabela, par.coluna, 'SELECT') THEN
      RAISE EXCEPTION 'authenticated consegue ler %.% direto na tabela', par.tabela, par.coluna;
    END IF;
  END LOOP;

  FOREACH tabela IN ARRAY ARRAY['drivers', 'lalamove_orders', 'lalamove_stops'] LOOP
    IF has_table_privilege('authenticated', 'public.' || tabela, 'SELECT') THEN
      RAISE EXCEPTION '%: authenticated voltou a ter SELECT de tabela', tabela;
    END IF;
    IF has_table_privilege('anon', 'public.' || tabela, 'SELECT') THEN
      RAISE EXCEPTION '%: anon le a tabela', tabela;
    END IF;
  END LOOP;

  -- A escrita que existia continua: o pedido grava a parada inteira.
  IF NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'INSERT')
     OR NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated perdeu a escrita de lalamove_stops.contact_phone';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.notification_messages', 'recipient_phone', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated perdeu a escrita de notification_messages.recipient_phone';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Pela tabela, de verdade: o SELECT do telefone tem de ser negado
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  caso record;
  recusou boolean;
BEGIN
  FOR caso IN SELECT * FROM (VALUES
      ('00000000-0000-0000-0000-00000a000001', 'drivers',               'SELECT phone FROM public.drivers LIMIT 1'),
      ('00000000-0000-0000-0000-00000a000001', 'lalamove_orders',       'SELECT customer_phone FROM public.lalamove_orders LIMIT 1'),
      ('00000000-0000-0000-0000-00000a000001', 'lalamove_stops',        'SELECT contact_phone FROM public.lalamove_stops LIMIT 1'),
      ('00000000-0000-0000-0000-00000a000001', 'notification_messages', 'SELECT recipient_phone FROM public.notification_messages LIMIT 1'),
      ('00000000-0000-0000-0000-00000a000003', 'lalamove_stops',        'SELECT contact_phone FROM public.lalamove_stops LIMIT 1'),
      ('00000000-0000-0000-0000-00000a000003', 'notification_messages', 'SELECT recipient_phone FROM public.notification_messages LIMIT 1')
    ) AS t(uid, tabela, sql)
  LOOP
    recusou := false;
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', caso.uid::text, 'role', 'authenticated')::text, true);
    BEGIN
      EXECUTE caso.sql;
    EXCEPTION WHEN insufficient_privilege THEN recusou := true;
    END;
    RESET ROLE;
    IF NOT recusou THEN
      RAISE EXCEPTION '% ainda le o telefone direto na tabela (%)', caso.tabela, caso.sql;
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Pela visao: admin e gerente veem inteiro, os demais RESTRITO, sem papel 0 linha
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  caso record;
  vistos integer;
  valor text;
  aberta boolean;
BEGIN
  FOR caso IN SELECT * FROM (VALUES
      ('00000000-0000-0000-0000-00000a000001', 'admin',    1, '+5541900000002', '+5541900000001'),
      ('00000000-0000-0000-0000-00000a000002', 'manager',  1, '+5541900000002', '+5541900000001'),
      ('00000000-0000-0000-0000-00000a000003', 'operator', 1, '***RESTRITO***', '***RESTRITO***'),
      ('00000000-0000-0000-0000-00000a000004', 'viewer',   1, '***RESTRITO***', '***RESTRITO***'),
      ('00000000-0000-0000-0000-00000a999999', 'sem papel', 0, NULL, NULL)
    ) AS t(uid, papel, linhas, telefone, telefone_cliente)
  LOOP
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', caso.uid::text, 'role', 'authenticated')::text, true);

    EXECUTE 'SELECT count(*) FROM public.drivers_safe_view' INTO vistos;
    IF vistos <> caso.linhas THEN
      RAISE EXCEPTION '%: leu % motoristas pela visao, esperava %', caso.papel, vistos, caso.linhas;
    END IF;

    IF caso.linhas > 0 THEN
      EXECUTE 'SELECT phone FROM public.drivers_safe_view LIMIT 1' INTO valor;
      IF valor IS DISTINCT FROM caso.telefone THEN
        RAISE EXCEPTION '%: telefone pela visao saiu %, esperava %', caso.papel, valor, caso.telefone;
      END IF;
    END IF;

    EXECUTE 'SELECT count(*) FROM public.orders_operator_view' INTO vistos;
    IF vistos <> caso.linhas THEN
      RAISE EXCEPTION '%: orders_operator_view devolveu % pedidos, esperava %', caso.papel, vistos, caso.linhas;
    END IF;

    -- A tela de pedidos do papel tem de abrir: se a visao dependesse de SELECT na tabela, viria
    -- "permission denied for table lalamove_orders" e o operador perderia a tela.
    -- orders_safe_view so abre para quem tem SELECT na tabela (admin e gerente) de proposito: a lista
    -- de pedidos le a tabela e pega o telefone pela orders_operator_view, que decide por papel.
    IF caso.papel IN ('admin', 'manager') THEN
      EXECUTE 'SELECT count(*) FROM public.orders_safe_view' INTO vistos;
      IF vistos <> caso.linhas THEN
        RAISE EXCEPTION '%: orders_safe_view devolveu % pedidos, esperava %', caso.papel, vistos, caso.linhas;
      END IF;
    END IF;

    -- O telefone do cliente vem pela visao que decide por papel, para todo papel com tela.
    IF caso.linhas > 0 THEN
      EXECUTE 'SELECT customer_phone FROM public.orders_operator_view LIMIT 1' INTO valor;
      IF valor IS DISTINCT FROM caso.telefone_cliente THEN
        RAISE EXCEPTION '%: telefone do cliente saiu %, esperava %', caso.papel, valor, caso.telefone_cliente;
      END IF;
    END IF;

    RESET ROLE;
  END LOOP;

  -- Operador le a parada e a mensagem, mas com o contato escondido.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000a000003', 'role', 'authenticated')::text, true);
  EXECUTE 'SELECT contact_phone FROM public.lalamove_stops_operator_view LIMIT 1' INTO valor;
  IF valor IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'operador deveria ver ***RESTRITO*** na parada, veio %', valor;
  END IF;
  EXECUTE 'SELECT recipient_phone FROM public.notification_messages_operator_view LIMIT 1' INTO valor;
  IF valor IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'operador deveria ver ***RESTRITO*** no destinatario, veio %', valor;
  END IF;
  RESET ROLE;

  -- Gerente ve o telefone inteiro da parada.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000a000002', 'role', 'authenticated')::text, true);
  EXECUTE 'SELECT contact_phone FROM public.lalamove_stops_operator_view LIMIT 1' INTO valor;
  IF valor IS DISTINCT FROM '+5541900000003' THEN
    RAISE EXCEPTION 'gerente deveria ver o telefone inteiro da parada, veio %', valor;
  END IF;
  RESET ROLE;

  -- Leitor nao le parada nem mensagem.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000a000004', 'role', 'authenticated')::text, true);
  EXECUTE 'SELECT count(*) FROM public.lalamove_stops_operator_view' INTO vistos;
  IF vistos <> 0 THEN
    RAISE EXCEPTION 'leitor nao deveria ler parada (leu %)', vistos;
  END IF;
  EXECUTE 'SELECT count(*) FROM public.notification_messages_operator_view' INTO vistos;
  IF vistos <> 0 THEN
    RAISE EXCEPTION 'leitor nao deveria ler mensagem (leu %)', vistos;
  END IF;
  RESET ROLE;

  -- Visita: nenhuma visao aberta.
  FOR caso IN SELECT * FROM (VALUES
      ('drivers_safe_view'), ('orders_operator_view'), ('lalamove_stops_operator_view'),
      ('notification_messages_operator_view')
    ) AS t(visao)
  LOOP
    EXECUTE format('SELECT has_table_privilege(''anon'', ''public.%I'', ''SELECT'')', caso.visao) INTO aberta;
    IF aberta THEN
      RAISE EXCEPTION '% esta aberta a visitante', caso.visao;
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Rodar de novo da o mesmo resultado
-- ---------------------------------------------------------------------------
\i /home/joaquim_ataides/projetos/_worktrees/Lalamove_V2/conserto-visoes/supabase/migrations/20270110017000_visoes_e_telefone_por_papel.sql

DO $$
BEGIN
  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN
    RAISE EXCEPTION 'a segunda passada devolveu a leitura do telefone';
  END IF;
END $$;