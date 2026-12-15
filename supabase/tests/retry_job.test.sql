-- Retry manual da Fila de Jobs (public.retry_job).
-- Carregado por supabase/tests/run.sh depois de 01_functions.sql, que traz o
-- corpo real de `retry_job` (20261228160000_retry_job_manual.sql) e de
-- `mark_job_failed` (20261122120200_job_queue_system.sql).
--
-- O caso 1 e a contraprova do bug: a tela mostrava Retry para job FAILED e o
-- hook chamava `mark_job_failed`, que devolve false nesse status. O assert
-- `mark_job_failed = false` prova que a RPC antiga recusa o job que a UI oferece.

\set ON_ERROR_STOP on

-- has_role real consulta user_roles; aqui um stub equivalente basta. Tem de ser
-- SECURITY DEFINER como o original (20260712210653): 04_rls_negativa.sql roda
-- como anon e as policies de produção chamam has_role, que sem definer daria
-- "permission denied for table user_roles" e derrubaria o harness no fim.
CREATE TABLE IF NOT EXISTS public.user_roles (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   uuid NOT NULL,
  role      public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

-- Colunas canonicas de job_queue (20261122120200_job_queue_system.sql:17) que o
-- stub de 00_stubs.sql, reduzido para os cenarios de geo, nao declara.
ALTER TABLE public.job_queue
  ADD COLUMN IF NOT EXISTS error_message text,
  ADD COLUMN IF NOT EXISTS error_stack   text,
  ADD COLUMN IF NOT EXISTS updated_at    timestamptz NOT NULL DEFAULT now();

-- auth.uid() do harness devolve NULL; aqui vem de uma GUC para trocar de ator.
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('test.uid', true), '')::uuid
$$;

DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

INSERT INTO public.user_roles (user_id, role)
VALUES ('00000000-0000-0000-0000-0000000000a1'::uuid, 'admin'::public.app_role)
ON CONFLICT DO NOTHING;

DO $t$
DECLARE
  v_admin  uuid := '00000000-0000-0000-0000-0000000000a1'::uuid;
  v_estranho uuid := '00000000-0000-0000-0000-0000000000b2'::uuid;
  v_id     uuid;
  v_res    jsonb;
  v_status text;
  v_att    integer;
  v_err    text;
  v_done   timestamptz;
  v_legado boolean;
BEGIN
  PERFORM set_config('test.uid', v_admin::text, false);

  -- Caso 1: job FAILED e' reenviado e o ciclo recomeca do zero.
  INSERT INTO public.job_queue (type, payload, status, attempts, max_attempts, error_message, completed_at)
  VALUES ('notification', '{}'::jsonb, 'FAILED', 3, 3, 'boom', now())
  RETURNING id INTO v_id;

  -- Contraprova: a RPC que o hook chamava antes recusa exatamente este job.
  v_legado := public.mark_job_failed(v_id, 'reenvio manual', NULL);
  IF v_legado IS NOT FALSE THEN
    RAISE EXCEPTION 'FALHOU: mark_job_failed aceitou job FAILED (a causa do bug mudou)';
  END IF;

  v_res := public.retry_job(v_id);
  IF (v_res ->> 'retried')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FALHOU: retry_job recusou job FAILED: %', v_res;
  END IF;

  SELECT status, attempts, error_message, completed_at
    INTO v_status, v_att, v_err, v_done
    FROM public.job_queue WHERE id = v_id;

  IF v_status <> 'PENDING' THEN
    RAISE EXCEPTION 'FALHOU: job reenviado ficou em % (esperado PENDING)', v_status;
  END IF;
  IF v_att <> 0 THEN
    RAISE EXCEPTION 'FALHOU: attempts ficou % (esperado 0 - retry manual nao consome tentativa)', v_att;
  END IF;
  IF v_err IS NOT NULL OR v_done IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: erro/conclusao nao limpos (error_message=%, completed_at=%)', v_err, v_done;
  END IF;
  RAISE NOTICE 'ok: caso 1 - job FAILED volta para PENDING com attempts=0';

  -- Caso 2: job CANCELLED tambem pode ser reenviado.
  UPDATE public.job_queue SET status = 'CANCELLED', attempts = 1, completed_at = now() WHERE id = v_id;
  v_res := public.retry_job(v_id);
  IF (v_res ->> 'retried')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FALHOU: retry_job recusou job CANCELLED: %', v_res;
  END IF;
  SELECT status INTO v_status FROM public.job_queue WHERE id = v_id;
  IF v_status <> 'PENDING' THEN
    RAISE EXCEPTION 'FALHOU: job cancelado reenviado ficou em %', v_status;
  END IF;
  RAISE NOTICE 'ok: caso 2 - job CANCELLED volta para PENDING';

  -- Caso 3: job em andamento nao e' reenviado (duplicaria o trabalho do worker).
  UPDATE public.job_queue SET status = 'PROCESSING', attempts = 1 WHERE id = v_id;
  v_res := public.retry_job(v_id);
  IF (v_res ->> 'retried')::boolean IS NOT FALSE OR (v_res ->> 'reason') <> 'em_andamento' THEN
    RAISE EXCEPTION 'FALHOU: retry_job mexeu em job PROCESSING: %', v_res;
  END IF;
  SELECT status INTO v_status FROM public.job_queue WHERE id = v_id;
  IF v_status <> 'PROCESSING' THEN
    RAISE EXCEPTION 'FALHOU: job PROCESSING mudou de status para %', v_status;
  END IF;
  RAISE NOTICE 'ok: caso 3 - job PROCESSING recusado com reason=em_andamento';

  -- Caso 4: quem nao e' admin nao reenvia.
  UPDATE public.job_queue SET status = 'FAILED', attempts = 3 WHERE id = v_id;
  PERFORM set_config('test.uid', v_estranho::text, false);
  v_res := public.retry_job(v_id);
  IF (v_res ->> 'reason') <> 'sem_permissao' THEN
    RAISE EXCEPTION 'FALHOU: usuario sem papel admin conseguiu reenviar: %', v_res;
  END IF;
  SELECT status INTO v_status FROM public.job_queue WHERE id = v_id;
  IF v_status <> 'FAILED' THEN
    RAISE EXCEPTION 'FALHOU: job de usuario sem permissao saiu de FAILED (%): %', v_status, v_res;
  END IF;
  RAISE NOTICE 'ok: caso 4 - usuario sem papel admin recusado';

  -- Caso 5: job inexistente.
  PERFORM set_config('test.uid', v_admin::text, false);
  v_res := public.retry_job(gen_random_uuid());
  IF (v_res ->> 'reason') <> 'nao_encontrado' THEN
    RAISE EXCEPTION 'FALHOU: retry_job com id inexistente devolveu %', v_res;
  END IF;
  RAISE NOTICE 'ok: caso 5 - id inexistente devolve nao_encontrado';

  -- Caso 6: privilegios - `authenticated` executa, `anon` nao.
  IF NOT has_function_privilege('authenticated', 'public.retry_job(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: authenticated nao tem EXECUTE em retry_job';
  END IF;
  IF has_function_privilege('anon', 'public.retry_job(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: anon tem EXECUTE em retry_job';
  END IF;
  RAISE NOTICE 'ok: caso 6 - EXECUTE so para authenticated/service_role';
END
$t$;

\echo RETRY_JOB_OK
