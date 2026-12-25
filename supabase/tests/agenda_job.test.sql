-- DT-11 (item 718): jobs agendados para o futuro (public.add_job / enfileirar_job).
-- Carregado por supabase/tests/run.sh depois de 01_functions.sql, que traz o
-- corpo real de `add_job` e `enfileirar_job` (20261219120000_agenda_job_para_o_futuro.sql)
-- e de `get_next_jobs` (20261122120200_job_queue_system.sql).
--
-- Prova que `p_run_at` agenda gravando `next_retry_at`, que o consumidor
-- (`get_next_jobs`) so devolve o job quando a hora chega, que as chamadas
-- antigas sem o parametro continuam funcionando e que o papel admin/manager
-- da RPC da tela foi preservado.

\set ON_ERROR_STOP on

DO $t$
DECLARE
  v_admin    uuid := '00000000-0000-0000-0000-0000000000c3'::uuid;
  v_gerente  uuid := '00000000-0000-0000-0000-0000000000c4'::uuid;
  v_id       uuid;
  v_id_agora uuid;
  v_id_pass  uuid;
  v_id6      uuid;
  v_id6_dedup uuid;
  v_id_sched uuid;
  v_id_dedup uuid;
  v_res      jsonb;
  v_status   text;
  v_next     timestamptz;
  v_prio     integer;
  v_max      integer;
  v_dedup    text;
  v_meta     jsonb;
  v_run      timestamptz := date_trunc('second', now()) + interval '2 hours';
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  SELECT u, 'admin'::public.app_role
    FROM (VALUES (v_admin)) x(u)
   WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = v_admin AND role = 'admin');
  INSERT INTO public.user_roles (user_id, role)
  SELECT u, 'manager'::public.app_role
    FROM (VALUES (v_gerente)) x(u)
   WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = v_gerente AND role = 'manager');

  PERFORM set_config('request.jwt.claim.sub', v_admin::text, false);

  -- Caso 1: add_job com p_run_at futuro grava next_retry_at e mantem PENDING.
  v_id := public.add_job('notification', '{"a":1}'::jsonb, 5, 3, NULL, '{}'::jsonb, v_run);
  SELECT status, next_retry_at INTO v_status, v_next FROM public.job_queue WHERE id = v_id;
  IF v_status <> 'PENDING' THEN
    RAISE EXCEPTION 'FALHOU: job agendado nasceu com status % (esperado PENDING)', v_status;
  END IF;
  IF v_next IS DISTINCT FROM v_run THEN
    RAISE EXCEPTION 'FALHOU: next_retry_at = % (esperado p_run_at = %)', v_next, v_run;
  END IF;
  -- Contraprova do consumidor: get_next_jobs nao entrega o job antes da hora.
  IF EXISTS (SELECT 1 FROM public.get_next_jobs(100000) g WHERE g.id = v_id) THEN
    RAISE EXCEPTION 'FALHOU: get_next_jobs devolveu job agendado para daqui a 2h';
  END IF;
  RAISE NOTICE 'ok: caso 1 - p_run_at futuro agenda (next_retry_at) e get_next_jobs nao o entrega';

  -- Caso 2: sem p_run_at (chamada de 2 args, defaults) o job roda agora.
  v_id_agora := public.add_job('email', '{}'::jsonb);
  SELECT next_retry_at INTO v_next FROM public.job_queue WHERE id = v_id_agora;
  IF v_next IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: add_job sem p_run_at gravou next_retry_at = %', v_next;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.get_next_jobs(100000) g WHERE g.id = v_id_agora) THEN
    RAISE EXCEPTION 'FALHOU: job sem agendamento nao apareceu em get_next_jobs';
  END IF;
  RAISE NOTICE 'ok: caso 2 - sem p_run_at continua imediato';

  -- Caso 3: p_run_at no passado ja esta vencido (nao atrasa o job).
  v_id_pass := public.add_job(
    p_type => 'email', p_payload => '{}'::jsonb,
    p_run_at => now() - interval '5 minutes');
  IF NOT EXISTS (SELECT 1 FROM public.get_next_jobs(100000) g WHERE g.id = v_id_pass) THEN
    RAISE EXCEPTION 'FALHOU: job com p_run_at no passado nao apareceu em get_next_jobs';
  END IF;
  RAISE NOTICE 'ok: caso 3 - p_run_at vencido e devolvido na hora';

  -- Caso 4: chamada posicional antiga (6 args) continua valendo e o dedup cobre
  -- tambem o job agendado (nao duplica o mesmo evento).
  v_id6 := public.add_job('email', '{}'::jsonb, 4, 2, 'legado-6args', '{"k":1}'::jsonb);
  SELECT priority, max_attempts, dedup_key, metadata, next_retry_at
    INTO v_prio, v_max, v_dedup, v_meta, v_next
    FROM public.job_queue WHERE id = v_id6;
  IF v_prio <> 4 OR v_max <> 2 OR v_dedup <> 'legado-6args' OR v_meta <> '{"k":1}'::jsonb OR v_next IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: chamada de 6 args mudou (prio=%, max=%, dedup=%, meta=%, next=%)',
      v_prio, v_max, v_dedup, v_meta, v_next;
  END IF;
  v_id6_dedup := public.add_job('email', '{}'::jsonb, 4, 2, 'legado-6args', '{}'::jsonb, v_run);
  IF v_id6_dedup <> v_id6 THEN
    RAISE EXCEPTION 'FALHOU: dedup com job aberto devolveu outro id (% <> %)', v_id6_dedup, v_id6;
  END IF;
  v_id_sched := public.add_job('email', '{}'::jsonb, 5, 3, 'agenda-dedup', '{}'::jsonb, v_run);
  v_id_dedup := public.add_job('email', '{}'::jsonb, 5, 3, 'agenda-dedup', '{}'::jsonb, v_run + interval '1 hour');
  IF v_id_dedup <> v_id_sched THEN
    RAISE EXCEPTION 'FALHOU: dedup de job agendado devolveu outro id (% <> %)', v_id_dedup, v_id_sched;
  END IF;
  RAISE NOTICE 'ok: caso 4 - 6 args posicionais preservados e dedup cobre o agendado';

  -- Caso 5: enfileirar_job (tela) como admin agenda e mantem clamp/papel.
  v_res := public.enfileirar_job('bitrix_sync', '{}'::jsonb, 7, 2, v_run);
  IF (v_res ->> 'created')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FALHOU: admin nao conseguiu agendar bitrix_sync: %', v_res;
  END IF;
  SELECT status, next_retry_at, priority, max_attempts
    INTO v_status, v_next, v_prio, v_max
    FROM public.job_queue WHERE id = (v_res ->> 'id')::uuid;
  IF v_status <> 'PENDING' OR v_next IS DISTINCT FROM v_run OR v_prio <> 7 OR v_max <> 2 THEN
    RAISE EXCEPTION 'FALHOU: enfileirar_job com p_run_at gravou status=%, next=%, prio=%, max=%',
      v_status, v_next, v_prio, v_max;
  END IF;
  RAISE NOTICE 'ok: caso 5 - enfileirar_job como admin agenda em next_retry_at';

  -- Caso 6: papel preservado — gerente agenda tipo permitido, mas nao tipo de envio externo.
  PERFORM set_config('request.jwt.claim.sub', v_gerente::text, false);
  v_res := public.enfileirar_job('bitrix_sync', '{}'::jsonb, 5, 3, v_run);
  IF (v_res ->> 'created')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FALHOU: gerente nao conseguiu agendar bitrix_sync: %', v_res;
  END IF;
  SELECT next_retry_at INTO v_next FROM public.job_queue WHERE id = (v_res ->> 'id')::uuid;
  IF v_next IS DISTINCT FROM v_run THEN
    RAISE EXCEPTION 'FALHOU: gerente agendou sem gravar next_retry_at (%)', v_next;
  END IF;
  v_res := public.enfileirar_job('email', '{}'::jsonb, 5, 3, v_run);
  IF (v_res ->> 'reason') <> 'tipo_requer_admin' THEN
    RAISE EXCEPTION 'FALHOU: gerente agendou envio externo: %', v_res;
  END IF;
  RAISE NOTICE 'ok: caso 6 - admin/manager e bloqueio de envio externo preservados';

<<<<<<< HEAD
  -- Caso 7: chamada de 6 args sem p_run_at continua imediata (o app sempre
  -- manda os 6; a de 4 args era legado e a reconciliacao 20261224230000 a removeu).
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, false);
  v_res := public.enfileirar_job('bitrix_sync', '{}'::jsonb, 5, 3, NULL, '{}'::jsonb);
  IF (v_res ->> 'created')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FALHOU: enfileirar_job de 6 args sem p_run_at recusou: %', v_res;
  END IF;
  SELECT next_retry_at INTO v_next FROM public.job_queue WHERE id = (v_res ->> 'id')::uuid;
  IF v_next IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: enfileirar_job sem p_run_at gravou next_retry_at = %', v_next;
  END IF;
  RAISE NOTICE 'ok: caso 7 - enfileirar_job sem p_run_at continua imediato';
=======
  -- Caso 7: chamada antiga de 4 args de enfileirar_job continua imediata.
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, false);
  v_res := public.enfileirar_job('bitrix_sync', '{}'::jsonb, 5, 3);
  IF (v_res ->> 'created')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FALHOU: enfileirar_job de 4 args recusou: %', v_res;
  END IF;
  SELECT next_retry_at INTO v_next FROM public.job_queue WHERE id = (v_res ->> 'id')::uuid;
  IF v_next IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: enfileirar_job de 4 args gravou next_retry_at = %', v_next;
  END IF;
  RAISE NOTICE 'ok: caso 7 - enfileirar_job de 4 args continua imediato';
>>>>>>> origin/claude/feat-fila-agendamento-e-dlq-2212-2055

  -- Caso 8: sobrecargas antigas removidas e least privilege aplicado.
  IF to_regprocedure('public.add_job(text,jsonb,integer,integer,text,jsonb)') IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: assinatura antiga de add_job (6 args) ainda existe';
  END IF;
  IF to_regprocedure('public.enfileirar_job(text,jsonb,integer,integer)') IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: assinatura antiga de enfileirar_job (4 args) ainda existe';
  END IF;
  IF has_function_privilege('anon', 'public.add_job(text,jsonb,integer,integer,text,jsonb,timestamptz)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.add_job(text,jsonb,integer,integer,text,jsonb,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: anon/authenticated executam add_job (so service_role deveria)';
  END IF;
<<<<<<< HEAD
  IF NOT has_function_privilege('authenticated', 'public.enfileirar_job(text,jsonb,integer,integer,timestamptz,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: authenticated nao tem EXECUTE em enfileirar_job';
  END IF;
  IF has_function_privilege('anon', 'public.enfileirar_job(text,jsonb,integer,integer,timestamptz,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: anon tem EXECUTE em enfileirar_job';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.enfileirar_job(text,jsonb,integer,integer,timestamptz,jsonb)', 'EXECUTE') THEN
=======
  IF NOT has_function_privilege('authenticated', 'public.enfileirar_job(text,jsonb,integer,integer,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: authenticated nao tem EXECUTE em enfileirar_job';
  END IF;
  IF has_function_privilege('anon', 'public.enfileirar_job(text,jsonb,integer,integer,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: anon tem EXECUTE em enfileirar_job';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.enfileirar_job(text,jsonb,integer,integer,timestamptz)', 'EXECUTE') THEN
>>>>>>> origin/claude/feat-fila-agendamento-e-dlq-2212-2055
    RAISE EXCEPTION 'FALHOU: service_role sem EXECUTE em enfileirar_job';
  END IF;
  RAISE NOTICE 'ok: caso 8 - assinaturas antigas removidas e privilegios corretos';
END
$t$;

\echo AGENDA_JOB_OK
