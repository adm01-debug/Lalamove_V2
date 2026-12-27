-- O telefone digitado num pedido nao some: 20270110009500, aplicada duas vezes.
\set ON_ERROR_STOP on
SET ROLE service_role;
INSERT INTO public.lalamove_stops (order_id, stop_index, contact_name, contact_phone)
VALUES ('00000000-0000-0000-0000-00000000000a', 2, 'Portaria', '+5541900000002');
UPDATE public.lalamove_stops SET contact_phone = '+5541900000003';   -- corrigiu
UPDATE public.lalamove_stops SET contact_phone = '+5541900000003';   -- igual: nao repete
UPDATE public.lalamove_stops SET contact_phone = '***RESTRITO***';   -- mascara nao e telefone
UPDATE public.lalamove_orders SET customer_phone = NULL;             -- esvaziou
DELETE FROM public.lalamove_stops;                                   -- parada apagada
RESET ROLE;

DO $$
DECLARE v text; c text;
BEGIN
  SELECT string_agg(papel || ' ' || telefone, ', ' ORDER BY id) INTO v FROM public.pedido_telefones_digitados;
  IF v IS DISTINCT FROM 'entrega +5541900000001, parada +5541900000002, parada +5541900000003' THEN
    RAISE EXCEPTION 'guardados fora do esperado: %', v;
  END IF;

  -- Nem o dono do banco altera, apaga ou esvazia; e o pedido com telefone nao e excluido.
  FOREACH c IN ARRAY ARRAY[
    'UPDATE public.pedido_telefones_digitados SET telefone = ''1''',
    'DELETE FROM public.pedido_telefones_digitados',
    'TRUNCATE public.pedido_telefones_digitados',
    'DELETE FROM public.lalamove_orders'
  ] LOOP
    BEGIN
      EXECUTE c;
    EXCEPTION WHEN insufficient_privilege OR foreign_key_violation THEN CONTINUE;
    END;
    RAISE EXCEPTION 'deveria ser recusado: %', c;
  END LOOP;

  -- Nem em sessao de replicacao, usada para restaurar e copiar dados (20270110010500).
  SET LOCAL session_replication_role = replica;
  FOREACH c IN ARRAY ARRAY[
    'UPDATE public.pedido_telefones_digitados SET telefone = ''1''',
    'DELETE FROM public.pedido_telefones_digitados',
    'TRUNCATE public.pedido_telefones_digitados'
  ] LOOP
    BEGIN
      EXECUTE c;
    EXCEPTION WHEN insufficient_privilege THEN CONTINUE;
    END;
    RAISE EXCEPTION 'deveria ser recusado em replicacao: %', c;
  END LOOP;
  SET LOCAL session_replication_role = origin;
END $$;

-- Quem le: administrador e gerente com segundo fator.
DO $$
DECLARE q record; n integer;
BEGIN
  FOR q IN SELECT * FROM (VALUES ('admin','aal2',3), ('manager','aal2',3), ('manager','aal1',0),
                                 ('operator','aal2',0), ('viewer','aal2',0)) t(papel, aal, espera) LOOP
    PERFORM set_config('teste.papel', q.papel, true), set_config('teste.aal', q.aal, true);
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO n FROM public.pedido_telefones_digitados;
    RESET ROLE;
    IF n <> q.espera THEN RAISE EXCEPTION '% % leu % (esperado %)', q.papel, q.aal, n, q.espera; END IF;
  END LOOP;
  IF has_table_privilege('anon', 'public.pedido_telefones_digitados', 'SELECT')
     OR has_table_privilege('service_role', 'public.pedido_telefones_digitados', 'INSERT, UPDATE, DELETE, TRUNCATE')
     OR has_table_privilege('authenticated', 'public.pedido_telefones_digitados', 'INSERT, UPDATE, DELETE, TRUNCATE') THEN
    RAISE EXCEPTION 'permissao sobrando na tabela de telefones';
  END IF;
END $$;
\echo OK telefone digitado
