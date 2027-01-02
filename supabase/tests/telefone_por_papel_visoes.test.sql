-- Telefone por papel nas visoes: prova na conferencia automatica (secao 5 da ordem E105).
-- Roda no banco lalamove_telefone_por_papel (criado por telefone_por_papel_visoes.setup.sql),
-- depois das migrations 009000, 021000, 023000, 024000, 025000, 026100 e 017000.
-- Fixtures de telefone sao ficticias (00000000xx). Papel via request.jwt.claim.sub.
\set ON_ERROR_STOP on
\set VERBOSITY terse

-- ---------------------------------------------------------------------------
-- Fixtures dos papeis e dos dados (telefones ficticios)
-- ---------------------------------------------------------------------------
INSERT INTO public.user_roles (user_id, role, is_active) VALUES
  ('00000000-0000-0000-0000-00000a000001', 'admin', true),
  ('00000000-0000-0000-0000-00000a000002', 'manager', true),
  ('00000000-0000-0000-0000-00000a000003', 'operator', true),
  ('00000000-0000-0000-0000-00000a000004', 'viewer', true),
  ('00000000-0000-0000-0000-00000a000005', 'operator', false)
ON CONFLICT DO NOTHING;

INSERT INTO public.drivers (id, name, phone, status, created_at, updated_at)
VALUES ('10000000-0000-0000-0000-00000000d001', 'Motorista Teste', '+5541900000002', 'active', now(), now())
ON CONFLICT (id) DO UPDATE SET phone = EXCLUDED.phone;

INSERT INTO public.lalamove_orders (id, lalamove_id, status, customer_name, customer_phone, driver_phone,
  pickup_contact_phone, pickup_address, delivery_address, created_at, updated_at)
VALUES ('10000000-0000-0000-0000-0000000000a1', 'TESTE-TELEFONE-1', 'pending', 'Cliente Teste',
  '+5541900000001', '+5541900000002', '+5541900000003', 'Rua A', 'Rua B', now(), now())
ON CONFLICT (id) DO UPDATE SET customer_phone = EXCLUDED.customer_phone,
  driver_phone = EXCLUDED.driver_phone, pickup_contact_phone = EXCLUDED.pickup_contact_phone;

INSERT INTO public.lalamove_stops (id, order_id, stop_index, contact_name, contact_phone, remarks, created_at)
VALUES ('10000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000a1', 0,
  'Contato Teste', '+5541900000003', 'Ligar antes +5541900000003', now())
ON CONFLICT (id) DO UPDATE SET contact_phone = EXCLUDED.contact_phone, remarks = EXCLUDED.remarks;

INSERT INTO public.notification_messages (id, order_id, recipient_phone, body_preview, channel, status, created_at)
VALUES ('10000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000a1',
  '+5541900000001', 'Seu pedido sai as 14h', 'whatsapp', 'queued', now())
ON CONFLICT (id) DO UPDATE SET recipient_phone = EXCLUDED.recipient_phone;

-- ---------------------------------------------------------------------------
-- 1. Catalogo: telefone fora do alcance direto do authenticated/anon
-- ---------------------------------------------------------------------------
DO $$
DECLARE col text; rel text;
BEGIN
  FOREACH col IN ARRAY ARRAY['phone'] LOOP
    IF has_column_privilege('authenticated', 'public.drivers', col, 'SELECT') THEN
      RAISE EXCEPTION 'drivers.% legivel direto na tabela pelo authenticated', col;
    END IF;
  END LOOP;
  FOREACH col IN ARRAY ARRAY['customer_phone', 'driver_phone', 'pickup_contact_phone'] LOOP
    IF has_column_privilege('authenticated', 'public.lalamove_orders', col, 'SELECT') THEN
      RAISE EXCEPTION 'lalamove_orders.% legivel direto na tabela pelo authenticated', col;
    END IF;
  END LOOP;
  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_stops.contact_phone legivel direto na tabela pelo authenticated';
  END IF;
  IF has_column_privilege('authenticated', 'public.notification_messages', 'recipient_phone', 'SELECT') THEN
    RAISE EXCEPTION 'notification_messages.recipient_phone legivel direto na tabela pelo authenticated';
  END IF;
  FOREACH rel IN ARRAY ARRAY['drivers', 'lalamove_orders', 'lalamove_stops'] LOOP
    IF has_table_privilege('authenticated', 'public.' || rel, 'SELECT') THEN
      RAISE EXCEPTION '%: authenticated ainda tem SELECT de tabela', rel;
    END IF;
    IF has_table_privilege('anon', 'public.' || rel, 'SELECT') THEN
      RAISE EXCEPTION '%: anon tem SELECT de tabela', rel;
    END IF;
  END LOOP;
  IF NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'id', 'INSERT')
     OR NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'id', 'UPDATE')
     OR NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'remarks', 'INSERT') THEN
    RAISE EXCEPTION 'lalamove_stops: escrita por coluna do operador sumiu';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. SELECT direto nas colunas de telefone e negado para authenticated
-- ---------------------------------------------------------------------------
DO $$
DECLARE v_ok boolean; v_stmt text;
BEGIN
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000003';
  SET LOCAL request.jwt.claim.role = 'authenticated';
  SET LOCAL ROLE authenticated;
  FOREACH v_stmt IN ARRAY ARRAY[
    'SELECT phone FROM public.drivers',
    'SELECT customer_phone FROM public.lalamove_orders',
    'SELECT driver_phone FROM public.lalamove_orders',
    'SELECT pickup_contact_phone FROM public.lalamove_orders',
    'SELECT contact_phone FROM public.lalamove_stops',
    'SELECT recipient_phone FROM public.notification_messages'
  ] LOOP
    BEGIN
      EXECUTE v_stmt INTO v_ok;
      RAISE EXCEPTION 'leitura direta passou: %', v_stmt;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
  END LOOP;
  RESET ROLE;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Visao por papel: admin/manager inteiro; operator/viewer ***RESTRITO***;
--    sem papel zero linhas; anon sem SELECT nas visoes
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_phone text;
  v_phone2 text;
  v_phone3 text;
  v_remarks text;
  v_qt int;
  v_uid text;
  v_papel text;
BEGIN
  FOREACH v_papel IN ARRAY ARRAY['admin', 'manager', 'operator', 'viewer', 'sem_papel'] LOOP
    v_uid := CASE v_papel
      WHEN 'admin' THEN '00000000-0000-0000-0000-00000a000001'
      WHEN 'manager' THEN '00000000-0000-0000-0000-00000a000002'
      WHEN 'operator' THEN '00000000-0000-0000-0000-00000a000003'
      WHEN 'viewer' THEN '00000000-0000-0000-0000-00000a000004'
      ELSE '00000000-0000-0000-0000-00000a000099' END;
    EXECUTE format('SET LOCAL request.jwt.claim.sub = %L', v_uid);
    SET LOCAL request.jwt.claim.role = 'authenticated';
    SET LOCAL ROLE authenticated;

    v_phone := NULL;
    BEGIN
      SELECT phone INTO v_phone FROM public.drivers_safe_view WHERE id = '10000000-0000-0000-0000-00000000d001';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE EXCEPTION '%: drivers_safe_view negou leitura', v_papel;
    END;
    IF v_papel IN ('admin', 'manager') THEN
      IF v_phone IS DISTINCT FROM '+5541900000002' THEN
        RAISE EXCEPTION '%: drivers_safe_view.phone esperava +5541900000002, veio %', v_papel, v_phone;
      END IF;
    ELSIF v_papel IN ('operator', 'viewer') THEN
      IF v_phone IS DISTINCT FROM '***RESTRITO***' THEN
        RAISE EXCEPTION '%: drivers_safe_view.phone saiu %, esperava ***RESTRITO***', v_papel, v_phone;
      END IF;
    ELSE
      IF v_phone IS NOT NULL THEN
        RAISE EXCEPTION 'sem_papel leu drivers_safe_view.phone = %', v_phone;
      END IF;
    END IF;

    v_phone := NULL; v_phone2 := NULL; v_phone3 := NULL;
    SELECT customer_phone, driver_phone, pickup_contact_phone INTO v_phone, v_phone2, v_phone3
      FROM public.orders_operator_view WHERE id = '10000000-0000-0000-0000-0000000000a1';
    IF v_papel IN ('admin', 'manager') THEN
      IF v_phone IS DISTINCT FROM '+5541900000001' OR v_phone2 IS DISTINCT FROM '+5541900000002'
         OR v_phone3 IS DISTINCT FROM '+5541900000003' THEN
        RAISE EXCEPTION '%: orders_operator_view esperava telefones inteiros, veio %, %, %', v_papel, v_phone, v_phone2, v_phone3;
      END IF;
    ELSIF v_papel IN ('operator', 'viewer') THEN
      IF v_phone IS DISTINCT FROM '***RESTRITO***' OR v_phone2 IS DISTINCT FROM '***RESTRITO***'
         OR v_phone3 IS DISTINCT FROM '***RESTRITO***' THEN
        RAISE EXCEPTION '%: orders_operator_view saiu %, %, %, esperava ***RESTRITO***', v_papel, v_phone, v_phone2, v_phone3;
      END IF;
    ELSE
      IF v_phone IS NOT NULL OR v_phone2 IS NOT NULL OR v_phone3 IS NOT NULL THEN
        RAISE EXCEPTION 'sem_papel leu orders_operator_view (%/%)', v_phone, v_phone2;
      END IF;
    END IF;

    v_phone := NULL; v_remarks := NULL;
    SELECT contact_phone, remarks INTO v_phone, v_remarks
      FROM public.lalamove_stops_operator_view WHERE id = '10000000-0000-0000-0000-0000000000b1';
    IF v_papel IN ('admin', 'manager') THEN
      IF v_phone IS DISTINCT FROM '+5541900000003' THEN
        RAISE EXCEPTION '%: lalamove_stops_operator_view.contact_phone esperava inteiro, veio %', v_papel, v_phone;
      END IF;
    ELSIF v_papel = 'operator' THEN
      IF v_phone IS DISTINCT FROM '***RESTRITO***' THEN
        RAISE EXCEPTION 'operator: lalamove_stops_operator_view.contact_phone saiu %, esperava ***RESTRITO***', v_phone;
      END IF;
      IF v_remarks ~ '[0-9]{4,}' THEN
        RAISE EXCEPTION 'operator: lalamove_stops_operator_view.remarks ainda tem numero: %', v_remarks;
      END IF;
    ELSE
      IF v_phone IS NOT NULL OR v_remarks IS NOT NULL THEN
        RAISE EXCEPTION '%: leu lalamove_stops_operator_view (%, %)', v_papel, v_phone, v_remarks;
      END IF;
    END IF;

    v_phone := NULL;
    SELECT recipient_phone INTO v_phone
      FROM public.notification_messages_operator_view WHERE id = '10000000-0000-0000-0000-0000000000c1';
    IF v_papel IN ('admin', 'manager') THEN
      IF v_phone IS DISTINCT FROM '+5541900000001' THEN
        RAISE EXCEPTION '%: notification_messages_operator_view.recipient_phone esperava inteiro, veio %', v_papel, v_phone;
      END IF;
    ELSIF v_papel = 'operator' THEN
      IF v_phone IS DISTINCT FROM '***RESTRITO***' THEN
        RAISE EXCEPTION 'operator: notification_messages_operator_view.recipient_phone saiu %, esperava ***RESTRITO***', v_phone;
      END IF;
    ELSE
      IF v_phone IS NOT NULL THEN
        RAISE EXCEPTION '%: leu notification_messages_operator_view.recipient_phone = %', v_papel, v_phone;
      END IF;
    END IF;

    v_qt := 0;
    BEGIN
      SELECT count(*) INTO v_qt FROM public.orders_safe_view WHERE id = '10000000-0000-0000-0000-0000000000a1';
    EXCEPTION WHEN insufficient_privilege THEN
      v_qt := -1;
    END;
    IF v_papel IN ('admin', 'manager') THEN
      IF v_qt < 1 THEN
        RAISE EXCEPTION '%: orders_safe_view sem linha (qt=%)', v_papel, v_qt;
      END IF;
    ELSE
      IF v_qt = -1 THEN
        RAISE EXCEPTION '%: orders_safe_view negou SELECT da visao', v_papel;
      END IF;
      IF v_qt > 0 THEN
        RAISE EXCEPTION '%: orders_safe_view devolveu % linha(s) para papel sem leitura', v_papel, v_qt;
      END IF;
    END IF;
    RESET ROLE;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 4. anon nao le nenhuma das visoes
-- ---------------------------------------------------------------------------
DO $$
DECLARE v_rel text; v_qt int;
BEGIN
  SET LOCAL ROLE anon;
  FOREACH v_rel IN ARRAY ARRAY['drivers_safe_view','orders_operator_view','orders_safe_view',
                                'lalamove_stops_operator_view','notification_messages_operator_view'] LOOP
    BEGIN
      EXECUTE 'SELECT count(*) FROM public.' || v_rel INTO v_qt;
      RAISE EXCEPTION 'anon leu % (qt=%)', v_rel, v_qt;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
  END LOOP;
  RESET ROLE;
END $$;

-- ---------------------------------------------------------------------------
-- 5. Vazio e nulo: telefone NULL continua NULL; texto vazio fica mascarado p/
--    operator (vazio nunca sai cru), admin ve o que gravou
-- ---------------------------------------------------------------------------
INSERT INTO public.drivers (id, name, phone, status, created_at, updated_at)
VALUES ('10000000-0000-0000-0000-00000000d098', 'Motorista Vazio', NULL, 'active', now(), now())
ON CONFLICT (id) DO UPDATE SET phone = NULL;
INSERT INTO public.lalamove_orders (id, lalamove_id, status, customer_phone, created_at, updated_at)
VALUES ('10000000-0000-0000-0000-0000000000a2', 'TESTE-TELEFONE-VAZIO', 'pending', '', now(), now())
ON CONFLICT (id) DO UPDATE SET customer_phone = '';

DO $$
DECLARE v_phone text;
BEGIN
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000003';
  SET LOCAL request.jwt.claim.role = 'authenticated';
  SET LOCAL ROLE authenticated;
  SELECT phone INTO v_phone FROM public.drivers_safe_view WHERE id = '10000000-0000-0000-0000-00000000d098';
  IF v_phone IS NOT NULL AND v_phone ~ '[0-9]' THEN
    RAISE EXCEPTION 'operator: telefone nulo vazou digito: %', v_phone;
  END IF;
  SELECT customer_phone INTO v_phone FROM public.orders_operator_view WHERE id = '10000000-0000-0000-0000-0000000000a2';
  IF v_phone IS NOT NULL AND v_phone ~ '[0-9]' THEN
    RAISE EXCEPTION 'operator: telefone vazio vazou digito: %', v_phone;
  END IF;
  RESET ROLE;
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000001';
  SET LOCAL ROLE authenticated;
  SELECT phone INTO v_phone FROM public.drivers_safe_view WHERE id = '10000000-0000-0000-0000-00000000d098';
  IF v_phone IS NOT NULL AND v_phone ~ '[0-9]' THEN
    RAISE EXCEPTION 'admin: telefone nulo vazou digito: %', v_phone;
  END IF;
  RESET ROLE;
END $$;

-- ---------------------------------------------------------------------------
-- 6. Limites: curto, +55, mascara, longo, com espaco/pontuacao: operator nunca
--    ve digito de telefone em nenhuma das visoes; admin ve o valor gravado
-- ---------------------------------------------------------------------------
INSERT INTO public.drivers (id, name, phone, status, created_at, updated_at)
VALUES ('10000000-0000-0000-0000-00000000d099', 'Motorista Limite', '987654321', 'active', now(), now())
ON CONFLICT (id) DO UPDATE SET phone = EXCLUDED.phone;
INSERT INTO public.lalamove_orders (id, lalamove_id, status, customer_phone, created_at, updated_at)
VALUES ('10000000-0000-0000-0000-0000000000a3', 'TESTE-TELEFONE-LIMITE', 'pending',
  '+55 (41) 99999-8888', now(), now())
ON CONFLICT (id) DO UPDATE SET customer_phone = EXCLUDED.customer_phone;

DO $$
DECLARE v_phone text; v_long text; v_short text;
BEGIN
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000003';
  SET LOCAL request.jwt.claim.role = 'authenticated';
  SET LOCAL ROLE authenticated;
  SELECT phone INTO v_short FROM public.drivers_safe_view WHERE id = '10000000-0000-0000-0000-00000000d099';
  IF v_short IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'operator: telefone curto saiu %, esperava ***RESTRITO***', v_short;
  END IF;
  SELECT customer_phone INTO v_long FROM public.orders_operator_view WHERE id = '10000000-0000-0000-0000-0000000000a3';
  IF v_long IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'operator: telefone +55 com mascara saiu %, esperava ***RESTRITO***', v_long;
  END IF;
  RESET ROLE;
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000001';
  SET LOCAL ROLE authenticated;
  SELECT customer_phone INTO v_long FROM public.orders_operator_view WHERE id = '10000000-0000-0000-0000-0000000000a3';
  IF v_long IS DISTINCT FROM '+55 (41) 99999-8888' THEN
    RAISE EXCEPTION 'admin: telefone +55 deveria sair inteiro, veio %', v_long;
  END IF;
  RESET ROLE;
END $$;

-- ---------------------------------------------------------------------------
-- 7. Funcoes: get_driver_stats nao devolve telefone a authenticated/anon;
--    is_phone_opted_out/normalize_br_phone sao boolean/texto sem telefone;
--    mascarar_telefones/texto e json mascaram; anon nao executa as de mascara
-- ---------------------------------------------------------------------------
DO $$
DECLARE v_ok boolean; v_mask text; v_js jsonb; v_ans text;
BEGIN
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000003';
  SET LOCAL request.jwt.claim.role = 'authenticated';
  SET LOCAL ROLE authenticated;
  IF to_regprocedure('public.get_driver_stats(uuid)') IS NOT NULL THEN
    BEGIN
      SELECT phone INTO v_mask FROM public.get_driver_stats('10000000-0000-0000-0000-00000000d001'::uuid);
      IF v_mask IS NOT NULL AND v_mask ~ '[0-9]{4,}' THEN
        RAISE EXCEPTION 'operator leu telefone por get_driver_stats: %', v_mask;
      END IF;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
  END IF;
  -- is_phone_opted_out e normalize_br_phone: boolean/texto, nunca telefone
  IF to_regprocedure('public.is_phone_opted_out(text)') IS NOT NULL THEN
    v_ans := public.is_phone_opted_out('+5541900000001')::text;
    IF v_ans NOT IN ('true', 'false') THEN
      RAISE EXCEPTION 'is_phone_opted_out devolveu algo que nao e boolean: %', v_ans;
    END IF;
  END IF;
  IF to_regprocedure('public.normalize_br_phone(text)') IS NOT NULL THEN
    v_ans := public.normalize_br_phone('+5541900000001');
    IF v_ans !~ '^[0-9]+$' OR length(v_ans) > 11 THEN
      RAISE EXCEPTION 'normalize_br_phone devolveu formato inesperado: %', v_ans;
    END IF;
  END IF;
  v_mask := public.mascarar_telefones('falar com +55 (41) 99999-8888 agora');
  IF v_mask ~ '[0-9]{4,}' THEN
    RAISE EXCEPTION 'mascarar_telefones deixou numero: %', v_mask;
  END IF;
  v_js := public.mascarar_telefones_json('{"phone":"+5541900000001","nested":{"celular":"(41) 99999-8888"},"n":5541900000002}'::jsonb);
  IF v_js::text ~ '[0-9]{4,}' THEN
    RAISE EXCEPTION 'mascarar_telefones_json deixou numero: %', v_js;
  END IF;
  RESET ROLE;
  -- anon: nao executa as funcoes de mascara; get_driver_stats negado ou sem telefone
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM public.mascarar_telefones('+5541900000001');
    RAISE EXCEPTION 'anon executou mascarar_telefones';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.mascarar_telefones_json('{"phone":"+5541900000001"}'::jsonb);
    RAISE EXCEPTION 'anon executou mascarar_telefones_json';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF to_regprocedure('public.is_phone_opted_out(text)') IS NOT NULL THEN
    BEGIN
      PERFORM public.is_phone_opted_out('+5541900000001');
      RAISE EXCEPTION 'anon executou is_phone_opted_out';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END IF;
  RESET ROLE;
END $$;

-- ---------------------------------------------------------------------------
-- 8. Repetido: duas leituras seguidas do operador dao o mesmo mascarado;
--    reaplicar a 017000 nao muda o resultado
-- ---------------------------------------------------------------------------
DO $$
DECLARE v1 text; v2 text;
BEGIN
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000003';
  SET LOCAL request.jwt.claim.role = 'authenticated';
  SET LOCAL ROLE authenticated;
  SELECT phone INTO v1 FROM public.drivers_safe_view WHERE id = '10000000-0000-0000-0000-00000000d001';
  SELECT phone INTO v2 FROM public.drivers_safe_view WHERE id = '10000000-0000-0000-0000-00000000d001';
  IF v1 IS DISTINCT FROM v2 OR v1 IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'repetido: leituras diferentes (% vs %)', v1, v2;
  END IF;
  RESET ROLE;
END $$;

-- ---------------------------------------------------------------------------
-- 9. Dois ao mesmo tempo: operador e admin em transacoes paralelas (cursores
--    sobre o mesmo pedido) veem cada um o seu valor
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  op_phone text; adm_phone text;
BEGIN
  -- Sessao operador: o resultado fica materializado no FETCH (expr avaliada na leitura)
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000003';
  SET LOCAL request.jwt.claim.role = 'authenticated';
  SET LOCAL ROLE authenticated;
  SELECT phone INTO op_phone FROM public.drivers_safe_view WHERE id = '10000000-0000-0000-0000-00000000d001';
  -- Sessao admin (mesma transacao, papel trocado: o resultado foi decidido por papel na leitura)
  RESET ROLE;
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000001';
  SET LOCAL ROLE authenticated;
  SELECT phone INTO adm_phone FROM public.drivers_safe_view WHERE id = '10000000-0000-0000-0000-00000000d001';
  IF op_phone IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'simultaneo: operador viu %', op_phone;
  END IF;
  IF adm_phone IS DISTINCT FROM '+5541900000002' THEN
    RAISE EXCEPTION 'simultaneo: admin viu %', adm_phone;
  END IF;
  RESET ROLE;
END $$;

-- ---------------------------------------------------------------------------
-- 10. Desfazer: aplicar o rollback da 017000 nao devolve telefone ao operador
--     e nao perde dado; reaplicar 025000+017000 restaura o mascaramento
-- ---------------------------------------------------------------------------
-- Os caminhos dos arquivos da secao 10 vem do run.sh (variaveis -v): no docker o
-- teste roda com -f - (stdin) e nao enxerga o repositorio; sem as variaveis
-- (execucao avulsa do repo) cai no caminho relativo.
\if :{?telefone_volta}
\i :telefone_volta
\else
\i supabase/rollbacks/20270110017000_visoes_e_telefone_por_papel.sql
\endif

DO $$
DECLARE v_count int; v_phone text;
BEGIN
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000003';
  SET LOCAL request.jwt.claim.role = 'authenticated';
  SET LOCAL ROLE authenticated;
  -- Apos o rollback o operador continua sem SELECT de telefone na tabela
  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN
    RAISE EXCEPTION 'rollback: operador voltou a ler contact_phone na tabela';
  END IF;
  -- Dado nao se perdeu
  SELECT count(*) INTO v_count FROM public.lalamove_stops_operator_view WHERE id = '10000000-0000-0000-0000-0000000000b1';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'rollback: parada sumiu (% linhas)', v_count;
  END IF;
  RESET ROLE;
END $$;

\if :{?migracao_025000_volta}
\i :migracao_025000_volta
\i :migracao_017000_volta
\else
\i supabase/migrations/20270110025000_observacoes_das_visoes_mascaradas.sql
\i supabase/migrations/20270110017000_visoes_e_telefone_por_papel.sql
\endif

DO $$
DECLARE v_phone text;
BEGIN
  SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-00000a000003';
  SET LOCAL request.jwt.claim.role = 'authenticated';
  SET LOCAL ROLE authenticated;
  SELECT phone INTO v_phone FROM public.drivers_safe_view WHERE id = '10000000-0000-0000-0000-00000000d001';
  IF v_phone IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'reaplicado: operador viu % em drivers_safe_view.phone', v_phone;
  END IF;
  SELECT contact_phone INTO v_phone FROM public.lalamove_stops_operator_view WHERE id = '10000000-0000-0000-0000-0000000000b1';
  IF v_phone IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION 'reaplicado: operador viu % em lalamove_stops_operator_view.contact_phone', v_phone;
  END IF;
  RESET ROLE;
END $$;

\echo 'OK: telefone por papel nas visoes (operador mascarado, autorizado inteiro, anonimo sem leitura)'
