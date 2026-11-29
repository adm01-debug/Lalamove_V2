-- ============================================================================
-- Etapa 016 / A-001 — nenhuma credencial em texto puro em cron.job.command
--
-- Problema: os jobs HTTP do pg_cron guardavam o valor decifrado do vault
-- (dispatcher_key) DENTRO do texto do job:
--   * 20261123190000_cron_check_driver_alerts.sql:41-56  -> format(%L, v_key)
--   * 20261122140000_fix_crons_dispatcher.sql:119 e :133 -> apikey no comando
-- Como o pg_cron guarda `command` em claro, a chave continuava legivel para
-- quem lesse cron.job — e a funcao publica get_cron_jobs_status() (SEM
-- checagem de papel, SECURITY DEFINER) devolvia esse comando para qualquer
-- conta autenticada.
--
-- Correcao:
--   1. public.invoke_edge(p_fn, p_body) resolve URL/chave do vault em tempo de
--      execucao; o comando do job passa a ser literal, sem segredo.
--   2. Os 3 jobs HTTP sao reagendados usando a funcao.
--   3. get_cron_jobs_status() passa a exigir admin do painel.
--   4. invoke_edge e fechada para PUBLIC/anon/authenticated (senao vira proxy
--      autenticado para chamar qualquer edge com a chave do dispatcher).
--
-- REVERTER (passo de volta): vide comentario no fim do arquivo.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) invocar edge sem segredo no comando
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.invoke_edge(p_fn text, p_body jsonb DEFAULT '{}'::jsonb)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_key text;
  v_req bigint;
BEGIN
  IF p_fn IS NULL OR p_fn !~ '^[a-z0-9][a-z0-9-]{1,63}$' THEN
    RAISE EXCEPTION 'invoke_edge: nome de funcao invalido: %', p_fn;
  END IF;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'dispatcher_key' LIMIT 1;

  IF v_key IS NULL THEN
    RAISE WARNING 'invoke_edge(%): vault.dispatcher_key ausente', p_fn;
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := 'https://iecgydonctmabiijadsf.supabase.co/functions/v1/' || p_fn,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', v_key,
      'Authorization', 'Bearer ' || v_key
    ),
    body := COALESCE(p_body, '{}'::jsonb) || jsonb_build_object('time', now()),
    timeout_milliseconds := 25000
  ) INTO v_req;

  RETURN v_req;
END;
$function$;

REVOKE ALL ON FUNCTION public.invoke_edge(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invoke_edge(text, jsonb) TO service_role;

COMMENT ON FUNCTION public.invoke_edge IS
  'Chama uma edge function com a chave do vault em tempo de execucao, para o pg_cron nao guardar segredo em cron.job.command (etapa 016)';

-- ---------------------------------------------------------------------------
-- 2) reagendar os jobs HTTP sem segredo no comando
-- ---------------------------------------------------------------------------
DO $r$
DECLARE
  v_job   record;
  v_cmd   text;
BEGIN
  FOR v_job IN
    SELECT * FROM (VALUES
      ('check-driver-alerts',               '*/2 * * * *', 'check-driver-alerts'),
      ('escalate-unacknowledged-alerts',    '*/5 * * * *', 'escalate-alerts'),
      ('lalamove_uapi_token_refresh_hourly','17 * * * *',  'lalamove-token-refresh')
    ) AS t(jobname, schedule, fn)
  LOOP
    v_cmd := format('select public.invoke_edge(%L)', v_job.fn);

    -- Reagenda so quando o comando atual ainda carrega segredo (apikey) ou e
    -- um net.http_post cru: job que ja usa invoke_edge fica como esta.
    IF EXISTS (
      SELECT 1 FROM cron.job j
       WHERE j.jobname = v_job.jobname
         AND (j.command ILIKE '%apikey%' OR j.command ILIKE '%net.http_post%')
    ) THEN
      PERFORM cron.unschedule(v_job.jobname);
      PERFORM cron.schedule(v_job.jobname, v_job.schedule, v_cmd);
    END IF;
  END LOOP;
END $r$;

-- ---------------------------------------------------------------------------
-- 3) get_cron_jobs_status deixa de vazar o comando para qualquer conta
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_cron_jobs_status()
RETURNS TABLE(
  jobid BIGINT,
  schedule TEXT,
  command TEXT,
  nodename TEXT,
  nodeport INTEGER,
  database TEXT,
  username TEXT,
  active BOOLEAN,
  jobname TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Mesma regra do requireRole do painel: quem nao e admin nao ve o comando
  -- agendado (pode conter URL interna e chave antiga). service_role (cron,
  -- jobs internos) passa: auth.uid() e NULL nesse contexto.
  IF auth.uid() IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_roles
     WHERE user_id = auth.uid() AND role = 'admin' AND is_active = true
  ) THEN
    RAISE EXCEPTION 'get_cron_jobs_status: acesso restrito a administradores'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY SELECT * FROM cron.job;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_cron_jobs_status() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_cron_jobs_status() TO service_role;

COMMENT ON FUNCTION public.get_cron_jobs_status IS
  'Status dos cron jobs (somente service_role; nao expoe cron.job para contas comuns)';

-- ---------------------------------------------------------------------------
-- Verificacao pos-apply (rodar no SQL editor):
--   select jobname, command from cron.job
--    where jobname in ('check-driver-alerts','escalate-unacknowledged-alerts',
--                      'lalamove_uapi_token_refresh_hourly');
--   -- nenhum command pode conter 'apikey' nem a chave literal.
--
-- REVERTER: regravar os jobs com o comando antigo (net.http_post com apikey
--   vindo do vault, como em 20261122140000:110-143) e, para a função de status,
--   rodar o CREATE OR REPLACE de 20251226010001_configure_pg_cron.sql:126-146.
--   A chave ja exposta em cron.job.command deve ser ROTACIONADA pelo dono
--   (pendencia registrada em docs/agentes/banco.md).
-- ============================================================================
