-- Corrida pedida pelo Loggi (20261230123000): guarda uma vez, so chama com a chave ligada e devolve o andamento.
-- Roda na estrutura completa do banco (kit de eventos e mascara de telefone aplicados). Desfaz tudo no fim.
\set ON_ERROR_STOP on
BEGIN;
CREATE FUNCTION pg_temp.pedido(p_loggi text, p_muda jsonb DEFAULT '{}') RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid();
  p jsonb := '{"local_nome":"Local","contato_nome":"Contato","contato_telefone":"41987654321","logradouro":"Rua A","numero":"10","bairro":"Bras","cidade":"Sao Paulo","uf":"SP","cep":"03000000"}';
BEGIN
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, dados, ids) VALUES (v, 'corrida.solicitada', 'loggi', now(),
    jsonb_build_object('tipo', 'coleta', 'solicitada_em', now(), 'veiculo', 'moto', 'valor_maximo', 150,
      'paradas', jsonb_build_array(p || '{"ordem":2,"papel":"entrega"}', p || '{"ordem":1,"papel":"coleta"}')) || p_muda,
    jsonb_build_object('loggi_corrida_id', p_loggi, 'loggi_coleta_id', 'col-1', 'estranho', 'x'));
  PERFORM public.evento_inbox_processar(v);
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.confere(p_ok boolean, p_o_que text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF p_ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHA: %', p_o_que; END IF; END $$;
INSERT INTO public.evento_destinos (nome, url, segredo_env, tipos, ativo) VALUES ('loggi', 'https://exemplo.invalid/x', 'PROMO_EVENTOS_LOGGI', ARRAY['corrida.status'], true)
  ON CONFLICT (nome) DO UPDATE SET ativo = true, tipos = ARRAY['corrida.status'];

DO $t$
DECLARE c public.corridas_solicitadas; n int; o jsonb;
BEGIN
  PERFORM pg_temp.confere((SELECT NOT ligada AND teto_sem_aprovacao = 150 FROM public.corrida_automatica), 'a chave tem de nascer desligada, com teto de 150');
  -- 1. guarda uma vez; repetido nao muda nada; desligada nao entra na fila
  PERFORM pg_temp.pedido('T-1'); PERFORM pg_temp.pedido('T-1', '{"valor_maximo":9999}');
  SELECT count(*) INTO n FROM public.corridas_solicitadas WHERE loggi_corrida_id = 'T-1';
  SELECT * INTO c FROM public.corridas_solicitadas WHERE loggi_corrida_id = 'T-1';
  PERFORM pg_temp.confere(n = 1 AND c.valor_maximo = 150 AND c.situacao = 'aguardando' AND c.paradas->0->>'papel' = 'coleta', 'pedido repetido ou paradas fora de ordem');
  PERFORM pg_temp.confere(NOT EXISTS (SELECT 1 FROM public.job_queue WHERE type = 'corrida_solicitada'), 'chave desligada nao pode chamar');
  -- 2. o que falta e pedido velho esperam uma pessoa, mesmo com a chave ligada
  UPDATE public.corrida_automatica SET ligada = true WHERE id = 1;
  PERFORM pg_temp.pedido('T-2', '{"veiculo":null}'); PERFORM pg_temp.pedido('T-3', jsonb_build_object('solicitada_em', now() - interval '3 hours'));
  PERFORM pg_temp.pedido('T-4', '{"valor_maximo":null}');
  PERFORM pg_temp.confere((SELECT count(*) = 3 FROM public.corridas_solicitadas WHERE loggi_corrida_id IN ('T-2','T-3','T-4') AND situacao = 'conferir' AND cardinality(pendencias) = 1), 'pendencia nao segurou');
  PERFORM pg_temp.confere(NOT EXISTS (SELECT 1 FROM public.job_queue WHERE type = 'corrida_solicitada'), 'pedido com pendencia entrou na fila');
  -- 3. ligada e completo: um trabalho, uma tentativa
  PERFORM pg_temp.pedido('T-5'); PERFORM pg_temp.pedido('T-5');
  PERFORM pg_temp.confere((SELECT count(*) = 1 AND max(max_attempts) = 1 FROM public.job_queue WHERE type = 'corrida_solicitada'), 'tinha de haver um trabalho de uma tentativa');
  -- 4. a volta: um aviso por estado, com os ids do Loggi, placa e custo, sem telefone
  SELECT * INTO c FROM public.corridas_solicitadas WHERE loggi_corrida_id = 'T-5';
  INSERT INTO public.lalamove_orders (id, lalamove_id, status, pickup_address, delivery_address, customer_name, total_cost)
    VALUES (c.id, 'O-5', 'ASSIGNING_DRIVER', 'a', 'b', 'c', 48.9);
  UPDATE public.lalamove_orders SET status = 'ON_GOING' WHERE id = c.id;
  PERFORM pg_temp.confere(NOT EXISTS (SELECT 1 FROM public.outbox WHERE chave_unica = 'lalamove:corrida:' || c.id || ':ON_GOING'), 'a caminho saiu sem a placa');
  UPDATE public.lalamove_orders SET driver_name = 'Fulano de Tal', driver_plate = 'AAA0A00', driver_phone = '+5541987654321' WHERE id = c.id;
  UPDATE public.lalamove_orders SET status = 'COMPLETED' WHERE id = c.id;
  SELECT count(*) INTO n FROM public.outbox WHERE tipo = 'corrida.status' AND ids->>'loggi_corrida_id' = 'T-5';
  PERFORM pg_temp.confere(n = 4, 'esperava 4 avisos, vieram ' || n);
  SELECT to_jsonb(x) INTO o FROM public.outbox x WHERE chave_unica = 'lalamove:corrida:' || c.id || ':COMPLETED';
  PERFORM pg_temp.confere((o->'dados'->>'custo')::numeric = 48.9 AND o->'dados'->>'veiculo_placa' = 'AAA0A00' AND o->'dados'->>'motorista_primeiro_nome' = 'Fulano'
    AND o->'ids'->>'loggi_coleta_id' = 'col-1' AND o->'ids'->>'lalamove_corrida_id' = c.id::text AND NOT o->'ids' ? 'estranho', 'aviso de entregue incompleto: ' || o::text);
  PERFORM pg_temp.confere(NOT EXISTS (SELECT 1 FROM public.outbox WHERE dados::text ~ '987654321|Tal'), 'telefone ou sobrenome do motorista saiu');
  -- 5. devolver sem contratar avisa uma vez
  SELECT * INTO c FROM public.corridas_solicitadas WHERE loggi_corrida_id = 'T-1';
  UPDATE public.corridas_solicitadas SET situacao = 'devolvida', motivo = 'acima_do_valor_maximo' WHERE id = c.id;
  UPDATE public.corridas_solicitadas SET situacao = 'devolvida' WHERE id = c.id;
  PERFORM pg_temp.confere((SELECT count(*) = 1 AND max(dados->>'motivo') = 'acima_do_valor_maximo' FROM public.outbox WHERE chave_unica = 'lalamove:corrida:' || c.id || ':REJECTED'), 'devolucao nao avisou');
  -- 6. corrida feita a mao segue como antes
  INSERT INTO public.lalamove_orders (lalamove_id, status, pickup_address, delivery_address, customer_name) VALUES ('O-manual', 'ASSIGNING_DRIVER', 'a', 'b', 'c');
  PERFORM pg_temp.confere(NOT EXISTS (SELECT 1 FROM public.outbox WHERE ids->>'lalamove_order_id' = 'O-manual'), 'corrida manual publicou pelo banco');
END $t$;

-- 7. quem le e quem muda a chave
DO $t$
DECLARE r text; p text; n int; m int; negou boolean;
BEGIN
  FOREACH p IN ARRAY ARRAY['admin', 'manager', 'operator', 'viewer', NULL] LOOP
    r := gen_random_uuid()::text;
    INSERT INTO auth.users (id, email) VALUES (r::uuid, r || '@exemplo.invalid');
    DELETE FROM public.user_roles WHERE user_id = r::uuid;
    IF p IS NOT NULL THEN INSERT INTO public.user_roles (user_id, role) VALUES (r::uuid, p::public.app_role); END IF;
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', r, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    SET LOCAL ROLE authenticated;
    SELECT count(*), count(*) FILTER (WHERE paradas::text ~ '987654321') INTO n, m FROM public.corridas_solicitadas_lista;
    BEGIN PERFORM 1 FROM public.corridas_solicitadas; negou := false; EXCEPTION WHEN insufficient_privilege THEN negou := true; END;
    PERFORM pg_temp.confere(negou, coalesce(p, 'sem papel') || ' leu a tabela direto');
    BEGIN PERFORM public.corrida_automatica_definir(true); negou := false; EXCEPTION WHEN insufficient_privilege THEN negou := true; END;
    PERFORM pg_temp.confere(negou, coalesce(p, 'sem papel') || ' mudou a chave sem o segundo fator');
    RESET ROLE;
    PERFORM pg_temp.confere((n > 0) = (p IN ('admin', 'manager', 'operator')) IS NOT FALSE AND (p IN ('admin', 'manager', 'operator') OR n = 0), coalesce(p, 'sem papel') || ' viu ' || n);
    PERFORM pg_temp.confere((m > 0) = coalesce(p IN ('admin', 'manager'), false), coalesce(p, 'sem papel') || ' telefone inteiro em ' || m);
    IF p = 'admin' THEN
      PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', r, 'role', 'authenticated', 'aal', 'aal2')::text, true);
      SET LOCAL ROLE authenticated; PERFORM public.corrida_automatica_definir(false); RESET ROLE;
      PERFORM pg_temp.confere((SELECT count(*) = 1 FROM public.corrida_automatica_historico WHERE alterada_por = r::uuid), 'a troca da chave nao ficou registrada');
    END IF;
  END LOOP;
END $t$;
SELECT 'corrida_solicitada: OK' AS resultado;
ROLLBACK;
