-- Entra como cada papel, le tudo o que o banco entrega e procura um telefone inteiro. As migrations entram duas vezes.
\set ON_ERROR_STOP on
CREATE FUNCTION public.teste_o_que_ve(p_papel text) RETURNS TABLE (relacao text, linhas bigint, telefones bigint) LANGUAGE plpgsql AS $$
DECLARE r record; cols text;
BEGIN
  PERFORM set_config('teste.papel', p_papel, true);
  FOR r IN SELECT c.oid, c.relname FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'v') ORDER BY 2 LOOP
    SELECT string_agg(format('%I::text', a.attname), ', ') INTO cols FROM pg_attribute a
     WHERE a.attrelid = r.oid AND a.attnum > 0 AND NOT a.attisdropped AND has_column_privilege('authenticated', r.oid, a.attnum, 'SELECT');
    CONTINUE WHEN cols IS NULL;
    SET LOCAL ROLE authenticated;
    EXECUTE format('SELECT count(*), count(*) FILTER (WHERE regexp_replace(concat_ws('' / '', %s), ''[ .-]'', '''', ''g'') ~ ''98765'') FROM public.%I', cols, r.relname)
      INTO linhas, telefones;
    RESET ROLE;
    relacao := r.relname;
    RETURN NEXT;
  END LOOP;
END $$;

DO $$
DECLARE p text; v text;
BEGIN
  FOREACH p IN ARRAY ARRAY['operator', 'viewer', ''] LOOP
    SELECT string_agg(relacao, ', ') INTO v FROM public.teste_o_que_ve(p) WHERE telefones > 0;
    IF v IS NOT NULL THEN RAISE EXCEPTION 'papel "%" le telefone inteiro em: %', p, v; END IF;
  END LOOP;

  -- Quem nao tem papel nao le nada.
  SELECT string_agg(relacao, ', ') INTO v FROM public.teste_o_que_ve('') WHERE linhas > 0;
  IF v IS NOT NULL THEN RAISE EXCEPTION 'conta sem papel le: %', v; END IF;

  -- Mascarar nao e esvaziar: cada um segue vendo a linha, e a gerencia ve o numero.
  SELECT string_agg(relacao, ', ' ORDER BY relacao) INTO v FROM public.teste_o_que_ve('operator') WHERE linhas > 0 AND relacao ~ 'view';
  IF v IS DISTINCT FROM 'drivers_safe_view, lalamove_stops_operator_view, notification_messages_operator_view, orders_operator_view' THEN
    RAISE EXCEPTION 'operador le as visoes: %', v;
  END IF;
  FOREACH p IN ARRAY ARRAY['admin', 'manager'] LOOP
    SELECT string_agg(relacao, ', ' ORDER BY relacao) INTO v FROM public.teste_o_que_ve(p) WHERE telefones > 0;
    IF v IS DISTINCT FROM 'drivers_safe_view, ext_colaboradores, ext_contatos, lalamove_stops_operator_view, notification_messages_operator_view, orders_operator_view, vw_cadastros_externos, vw_colaboradores' THEN
      RAISE EXCEPTION '% ve o telefone em: %', p, v;
    END IF;
  END LOOP;

  -- O resto do texto fica, e numero que nao e telefone tambem.
  IF public.mascarar_telefones('Bloco B, 41 98765-0012') IS DISTINCT FROM 'Bloco B, ***RESTRITO***'
     OR public.mascarar_telefones('Pedido 12345678, sala 101, CEP 80000-000') IS DISTINCT FROM 'Pedido 12345678, sala 101, CEP 80000-000'
     OR public.mascarar_telefones_json('{"n": 3, "a": ["ok", null]}') IS DISTINCT FROM '{"n": 3, "a": ["ok", null]}'::jsonb THEN
    RAISE EXCEPTION 'a mascara mexeu no que nao e telefone, ou deixou passar';
  END IF;
  RAISE NOTICE 'OK telefone por papel';
END $$;
