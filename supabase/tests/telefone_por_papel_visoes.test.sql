-- Telefone por papel (20270110017000): a prova por papel, medida no banco.
--
-- Para cada papel, tres perguntas:
--   1. o telefone sai da TABELA?  (tem de ser negado)
--   2. o telefone sai da VISAO?   (inteiro so para admin/gerente; os outros recebem ***RESTRITO***)
--   3. quem nao tem papel le alguma linha?  (tem de ser 0)
--
-- Roda no banco de ensaio, depois das migrations. Precisa de um pedido, um motorista, uma parada e uma
-- mensagem para ter o que ler.
\set ON_ERROR_STOP on

-- Fixture: service_role escreve porque a escrita com papel nao e o assunto aqui.
SET ROLE service_role;
INSERT INTO public.drivers (id, name, phone) VALUES
  ('00000000-0000-0000-0000-00000000d001', 'Motorista Teste', '+5541900000002');

INSERT INTO public.lalamove_orders (id, lalamove_id, status, customer_phone, customer_name, driver_phone, pickup_contact_phone)
VALUES ('00000000-0000-0000-0000-00000000a001', 'TESTE-TELEFONE-1', 'pending', '+5541900000001', 'Cliente', '+5541900000002', '+5541900000003');

INSERT INTO public.lalamove_stops (order_id, stop_index, contact_name, contact_phone)
VALUES ('00000000-0000-0000-0000-00000000a001', 0, 'Portaria', '+5541900000003');

INSERT INTO public.notification_messages (order_id, event, role, direction, channel, recipient_phone, body_preview)
VALUES ('00000000-0000-0000-0000-00000000a001', 'entrega', 'customer', 'outbound', 'whatsapp', '+5541900000001', 'Ola, entrega hoje');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 1. Direto na tabela: a coluna do telefone NAO esta legivel para ninguem logado
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  par record;
  n integer;
BEGIN
  FOR par IN SELECT * FROM (VALUES
      ('authenticated', 'lalamove_stops',        'contact_phone'),
      ('authenticated', 'lalamove_orders',       'customer_phone'),
      ('authenticated', 'lalamove_orders',       'driver_phone'),
      ('authenticated', 'lalamove_orders',       'pickup_contact_phone'),
      ('authenticated', 'drivers',               'phone'),
      ('authenticated', 'notification_messages', 'recipient_phone')
    ) AS t(papel, tabela, coluna)
  LOOP
    IF has_column_privilege(par.papel, 'public.' || par.tabela, par.coluna, 'SELECT') THEN
      RAISE EXCEPTION '% consegue ler %.% direto na tabela', par.papel, par.tabela, par.coluna;
    END IF;
  END LOOP;

  -- E o proprio SELECT * tem de falhar de verdade, nao so no catalogo.
  FOREACH n IN ARRAY ARRAY[1] LOOP
    SET LOCAL ROLE authenticated;
    BEGIN
      PERFORM phone FROM public.drivers LIMIT 1;
      RAISE EXCEPTION 'SELECT phone FROM drivers deveria ser negado';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    RESET ROLE;
  END LOOP;

  -- Nenhum grant de tabela nas tres tabelas que a visao cobre.
  FOR par IN SELECT unnest(ARRAY['drivers', 'lalamove_orders', 'lalamove_stops']) AS tabela LOOP
    IF has_table_privilege('authenticated', 'public.' || par.tabela, 'SELECT') THEN
      RAISE EXCEPTION '% voltou a ter SELECT de tabela', par.tabela;
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Pela visao: inteiro para admin e gerente, RESTRITO para os demais
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  caso record;
  vistos integer;
  valor text;
  esperado integer;
  esperado_valor text;
BEGIN
  FOR caso IN SELECT * FROM (VALUES
      -- papel,        e_gerencia, linhas_da_visao_de_motorista, telefone_esperado
      ('admin',     true,  1, '+5541900000002'),
      ('manager',   true,  1, '+5541900000002'),
      ('operator',  false, 1, '***RESTRITO***'),
      ('viewer',    false, 1, '***RESTRITO***'),
      ('sem_papel', false, 0, NULL)
    ) AS t(papel, e_gerencia, linhas, telefone)
  LOOP
    vistos := public.teste_como(caso.papel, 'SELECT count(*) FROM public.drivers_safe_view');
    IF vistos <> caso.linhas THEN
      RAISE EXCEPTION '%: leu % motoristas pela visao, esperava %', caso.papel, vistos, caso.linhas;
    END IF;

    IF caso.linhas > 0 THEN
      valor := public.teste_texto_como(caso.papel, 'SELECT phone FROM public.drivers_safe_view LIMIT 1');
      IF valor IS DISTINCT FROM caso.telefone THEN
        RAISE EXCEPTION '%: telefone pela visao saiu %, esperava %', caso.papel, valor, caso.telefone;
      END IF;
    END IF;
  END LOOP;

  -- Pedidos: leitor le, operador le, quem nao tem papel nao le.
  IF public.teste_como('viewer', 'SELECT count(*) FROM public.orders_operator_view') <> 1 THEN
    RAISE EXCEPTION 'leitor deveria ler o pedido pela orders_operator_view';
  END IF;
  IF public.teste_texto_como('operator', 'SELECT customer_phone FROM public.orders_operator_view LIMIT 1')
     IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'operador deveria ver ***RESTRITO*** em orders_operator_view';
  END IF;
  IF public.teste_como('sem_papel', 'SELECT count(*) FROM public.orders_operator_view') <> 0 THEN
    RAISE EXCEPTION 'quem nao tem papel nao deveria ler pedido';
  END IF;

  -- Paradas e mensagens: so administrador, gerente e operador.
  IF public.teste_como('viewer', 'SELECT count(*) FROM public.lalamove_stops_operator_view') <> 0 THEN
    RAISE EXCEPTION 'leitor nao deveria ler parada';
  END IF;
  IF public.teste_como('operator', 'SELECT count(*) FROM public.lalamove_stops_operator_view') <> 1 THEN
    RAISE EXCEPTION 'operador deveria ler a parada';
  END IF;
  IF public.teste_texto_como('operator', 'SELECT contact_phone FROM public.lalamove_stops_operator_view LIMIT 1')
     IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'operador deveria ver ***RESTRITO*** na parada';
  END IF;
  IF public.teste_texto_como('manager', 'SELECT contact_phone FROM public.lalamove_stops_operator_view LIMIT 1')
     IS DISTINCT FROM '+5541900000003' THEN
    RAISE EXCEPTION 'gerente deveria ver o telefone inteiro da parada';
  END IF;
  IF public.teste_como('sem_papel', 'SELECT count(*) FROM public.notification_messages_operator_view') <> 0 THEN
    RAISE EXCEPTION 'quem nao tem papel nao deveria ler mensagem';
  END IF;
  IF public.teste_texto_como('operator', 'SELECT recipient_phone FROM public.notification_messages_operator_view LIMIT 1')
     IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'operador deveria ver ***RESTRITO*** no destinatario';
  END IF;

  -- Visitante nao le visao nenhuma.
  FOREACH valor IN ARRAY ARRAY[
    'drivers_safe_view', 'orders_operator_view', 'lalamove_stops_operator_view',
    'notification_messages_operator_view'
  ] LOOP
    IF to_regclass('public.' || valor) IS NOT NULL
       AND has_table_privilege('anon', 'public.' || valor, 'SELECT') THEN
      RAISE EXCEPTION '% esta aberta a visitante', valor;
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 3. A escrita que existia continua: o pedido grava a parada inteira, com o telefone
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'INSERT')
     OR NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated perdeu a escrita da coluna contact_phone';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.notification_messages', 'recipient_phone', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated perdeu a escrita da coluna recipient_phone';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Rodar de novo da o mesmo resultado
-- ---------------------------------------------------------------------------
\i supabase/migrations/20270110017000_visoes_e_telefone_por_papel.sql

DO $$
BEGIN
  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN
    RAISE EXCEPTION 'a segunda passada devolveu a leitura do telefone';
  END IF;
END $$;