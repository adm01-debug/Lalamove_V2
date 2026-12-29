-- AT-12 — suite negativa de RLS.
--
-- Não testa "a função calcula certo": testa que o banco RECUSA. Cada bloco
-- assume um papel (anon, authenticated sem role, operator, admin, service_role),
-- aponta o JWT simulado e prova o que aquele papel pode e o que NÃO pode fazer
-- nas tabelas sensíveis (rastreamento ao vivo, alertas, pedidos, aprovação de
-- motorista e RBAC). As policies são as de produção, extraídas das migrations pelo
-- run.sh (05_policies_rls.sql) — este arquivo não inventa regra nenhuma.
--
-- Roda com `set ON_ERROR_STOP on`, então um ASSERT falso aborta o harness.

\set ON_ERROR_STOP on

BEGIN;

-- Usuários de teste: admin, operator, manager e um autenticado sem nenhum papel.
INSERT INTO public.user_roles (user_id, role) VALUES
  ('11111111-1111-1111-1111-111111111111', 'admin'),
  ('22222222-2222-2222-2222-222222222222', 'operator'),
  ('44444444-4444-4444-4444-444444444444', 'manager');

INSERT INTO public.permissions (id, name, module, action)
VALUES ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'teste.ler', 'teste', 'ler');

INSERT INTO public.role_permissions (role, permission_id)
VALUES ('operator', 'dddddddd-dddd-dddd-dddd-dddddddddddd');

-- Linhas de referência, inseridas como superusuário (bypassa RLS).
INSERT INTO public.lalamove_orders (id, lalamove_id, status)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TESTE-RLS', 'ACTIVE');

INSERT INTO public.alerts (id, type, title, message, order_id)
VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'ETA_DELAY', 'Teste RLS', 'linha de referencia',
        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');

INSERT INTO public.active_tracking (id, order_id, driver_id, current_latitude, current_longitude)
VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        '99999999-9999-9999-9999-999999999999', -23.55052000, -46.63330800);

-- ---------------------------------------------------------------------------
-- 1. anon (sem login): não lê nem escreve nada sensível.
-- ---------------------------------------------------------------------------
SET LOCAL ROLE anon;

DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.alerts;
  ASSERT n = 0, format('anon leu %s alertas; a policy publica voltou', n);

  SELECT count(*) INTO n FROM public.active_tracking;
  ASSERT n = 0, format('anon leu %s rastreamentos ao vivo', n);

  SELECT count(*) INTO n FROM public.lalamove_orders;
  ASSERT n = 0, format('anon leu %s pedidos', n);

  SELECT count(*) INTO n FROM public.driver_approval_queue;
  ASSERT n = 0, format('anon leu %s itens da fila de aprovacao', n);
END $test$;

DO $test$
BEGIN
  BEGIN
    INSERT INTO public.alerts (type, title, message) VALUES ('ETA_DELAY', 'anon', 'invasao');
    RAISE EXCEPTION 'anon conseguiu INSERT em alerts: a RLS nao bloqueou';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- esperado
  END;

  BEGIN
    INSERT INTO public.active_tracking (order_id, driver_id, current_latitude, current_longitude)
    VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '99999999-9999-9999-9999-999999999999',
            -23.55, -46.63);
    RAISE EXCEPTION 'anon conseguiu INSERT em active_tracking (o vetor do mapa simulado)';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $test$;

DO $test$
DECLARE n integer;
BEGIN
  UPDATE public.active_tracking SET current_latitude = 0;
  GET DIAGNOSTICS n = ROW_COUNT;
  ASSERT n = 0, format('anon alterou %s rastreamentos', n);

  DELETE FROM public.alerts;
  GET DIAGNOSTICS n = ROW_COUNT;
  ASSERT n = 0, format('anon apagou %s alertas', n);
END $test$;

RESET ROLE;

-- ---------------------------------------------------------------------------
-- 2. authenticated sem nenhum papel: continua sem acesso.
-- ---------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claim.sub" = '33333333-3333-3333-3333-333333333333';

DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.active_tracking;
  ASSERT n = 0, format('usuario sem papel leu %s rastreamentos', n);

  SELECT count(*) INTO n FROM public.alerts;
  ASSERT n = 0, format('usuario sem papel leu %s alertas', n);

  BEGIN
    INSERT INTO public.alerts (type, title, message) VALUES ('ETA_DELAY', 'sem papel', 'invasao');
    RAISE EXCEPTION 'usuario sem papel conseguiu INSERT em alerts';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $test$;

RESET ROLE;

-- ---------------------------------------------------------------------------
-- 3. operator: escreve alerta (permitido), mas NÃO apaga (só admin/manager).
-- ---------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';

DO $test$
DECLARE n integer; novo_id uuid;
BEGIN
  -- Diagnostico: se isto falhar, o problema e o JWT simulado, nao a RLS.
  ASSERT has_role(auth.uid(), 'operator'::public.app_role),
    'has_role nao reconheceu o operator: o JWT simulado nao chegou';

  SELECT count(*) INTO n FROM public.active_tracking;
  ASSERT n >= 1, format('operator deveria ler rastreamento, leu %s', n);

  -- Sem RETURNING: alerts nao tem policy SELECT para authenticated, e RETURNING
  -- exige uma. So o INSERT interessa aqui.
  INSERT INTO public.alerts (type, title, message)
  VALUES ('ETA_DELAY', 'operator', 'permitido');
  GET DIAGNOSTICS n = ROW_COUNT;
  ASSERT n = 1, format('operator inseriu %s alertas, esperado 1', n);
  novo_id := NULL;

  -- Sem WHERE de coluna: sem policy SELECT, filtrar por coluna exigiria ler a
  -- linha. Tudo roda em BEGIN ... ROLLBACK, entao apagar a tabela e seguro.
  DELETE FROM public.alerts;
  GET DIAGNOSTICS n = ROW_COUNT;
  ASSERT n = 0, format('operator apagou %s alertas; DELETE e so admin/manager', n);
END $test$;

RESET ROLE;

-- ---------------------------------------------------------------------------
-- 4. admin: apaga o alerta que o operator inseriu no bloco 3.
-- ---------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';

DO $test$
DECLARE n integer;
BEGIN
  ASSERT has_role(auth.uid(), 'admin'::public.app_role),
    'has_role nao reconheceu o admin: o JWT simulado nao chegou';

  DELETE FROM public.alerts;
  GET DIAGNOSTICS n = ROW_COUNT;
  ASSERT n >= 1, format('admin apagou %s alertas, esperado ao menos o do operator', n);
END $test$;

RESET ROLE;

-- ---------------------------------------------------------------------------
-- 5. service_role: acesso total, inclusive o que a RLS bloqueia.
-- ---------------------------------------------------------------------------
SET LOCAL ROLE service_role;

DO $test$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.active_tracking;
  ASSERT n >= 1, format('service_role leu %s rastreamentos', n);
END $test$;

RESET ROLE;

-- ---------------------------------------------------------------------------
-- 6. RBAC: ninguém escreve papel/permissão sem ser admin COM segundo fator.
--    UPDATE/DELETE vão sem WHERE: filtrar por coluna passaria pela policy de
--    SELECT e esconderia uma policy de escrita frouxa.
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  p record; cmd text; n integer; n_ur integer; n_perm integer; n_rp integer;
  -- Os testes anteriores do harness tambem deixam papeis: admin le todos.
  todos integer := (SELECT count(*) FROM public.user_roles);
BEGIN
  FOR p IN SELECT * FROM (VALUES
    ('anon',        'anon',          '',                                     'aal1', 0, 0, 0),
    ('sem papel',   'authenticated', '33333333-3333-3333-3333-333333333333', 'aal2', 0, 0, 0),
    ('operator',    'authenticated', '22222222-2222-2222-2222-222222222222', 'aal2', 1, 0, 0),
    ('manager',     'authenticated', '44444444-4444-4444-4444-444444444444', 'aal2', 1, 1, 1),
    ('admin aal1',  'authenticated', '11111111-1111-1111-1111-111111111111', 'aal1', NULL, 1, 1)
  ) AS v(nome, papel_db, sub, aal, le_user_roles, le_permissions, le_role_permissions)
  LOOP
    PERFORM set_config('request.jwt.claim.sub', p.sub, true);
    PERFORM set_config('request.jwt.claims', json_build_object('aal', p.aal)::text, true);
    PERFORM set_config('role', p.papel_db, true);

    SELECT count(*) INTO n_ur FROM public.user_roles;
    SELECT count(*) INTO n_perm FROM public.permissions;
    SELECT count(*) INTO n_rp FROM public.role_permissions;
    ASSERT n_ur = coalesce(p.le_user_roles, todos)
       AND n_perm = p.le_permissions AND n_rp = p.le_role_permissions,
      format('%s leu user_roles=%s permissions=%s role_permissions=%s', p.nome, n_ur, n_perm, n_rp);

    FOREACH cmd IN ARRAY ARRAY[
      $$INSERT INTO public.user_roles (user_id, role)
        VALUES ('33333333-3333-3333-3333-333333333333', 'admin')$$,
      $$INSERT INTO public.permissions (name, module, action) VALUES ('teste.x', 'teste', 'x')$$,
      $$INSERT INTO public.role_permissions (role, permission_id)
        VALUES ('viewer', 'dddddddd-dddd-dddd-dddd-dddddddddddd')$$
    ] LOOP
      BEGIN
        EXECUTE cmd;
        RAISE EXCEPTION '% conseguiu: %', p.nome, cmd;
      EXCEPTION WHEN insufficient_privilege THEN
        NULL; -- esperado
      END;
    END LOOP;

    FOREACH cmd IN ARRAY ARRAY[
      'UPDATE public.user_roles SET role = ''admin''',
      'UPDATE public.permissions SET action = ''x''',
      'UPDATE public.role_permissions SET role = ''viewer''',
      'DELETE FROM public.user_roles',
      'DELETE FROM public.role_permissions',
      'DELETE FROM public.permissions'
    ] LOOP
      EXECUTE cmd;
      GET DIAGNOSTICS n = ROW_COUNT;
      ASSERT n = 0, format('%s afetou %s linhas: %s', p.nome, n, cmd);
    END LOOP;

    PERFORM set_config('role', 'none', true);
  END LOOP;
END $test$;

-- ---------------------------------------------------------------------------
-- 7. admin com aal2: o caminho legítimo continua gravando.
-- ---------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
SET LOCAL "request.jwt.claims" = '{"aal":"aal2"}';

DO $test$
DECLARE cmd text; n integer;
BEGIN
  FOREACH cmd IN ARRAY ARRAY[
    $$INSERT INTO public.user_roles (user_id, role)
      VALUES ('33333333-3333-3333-3333-333333333333', 'viewer')$$,
    $$UPDATE public.user_roles SET is_active = false
      WHERE user_id = '33333333-3333-3333-3333-333333333333'$$,
    $$DELETE FROM public.user_roles WHERE user_id = '33333333-3333-3333-3333-333333333333'$$,
    $$INSERT INTO public.permissions (id, name, module, action)
      VALUES ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'teste.x', 'teste', 'x')$$,
    $$UPDATE public.permissions SET action = 'y' WHERE id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'$$,
    $$INSERT INTO public.role_permissions (role, permission_id)
      VALUES ('viewer', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee')$$,
    $$UPDATE public.role_permissions SET role = 'manager'
      WHERE permission_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'$$,
    $$DELETE FROM public.role_permissions WHERE permission_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'$$,
    $$DELETE FROM public.permissions WHERE id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'$$
  ] LOOP
    EXECUTE cmd;
    GET DIAGNOSTICS n = ROW_COUNT;
    ASSERT n = 1, format('admin aal2 afetou %s linhas: %s', n, cmd);
  END LOOP;
END $test$;

RESET ROLE;

-- ---------------------------------------------------------------------------
-- 8. Regressão: nenhuma tabela sensível pode voltar a ter policy para anon.
--    (foi o bug de 20260828000001_seed_fix_rls.sql, corrigido em 20261122150100)
-- ---------------------------------------------------------------------------
DO $test$
DECLARE tabela text; n integer;
BEGIN
  FOREACH tabela IN ARRAY ARRAY[
    'active_tracking', 'tracking_events', 'alerts', 'alerts_sent',
    'lalamove_orders', 'lalamove_stops', 'drivers', 'driver_approval_queue',
    'driver_incidents', 'lalamove_status_history',
    'user_roles', 'permissions', 'role_permissions'
  ] LOOP
    SELECT count(*) INTO n
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = tabela AND 'anon' = ANY (roles);
    ASSERT n = 0, format('tabela %s tem %s policy(s) para anon', tabela, n);
  END LOOP;
END $test$;

ROLLBACK;
