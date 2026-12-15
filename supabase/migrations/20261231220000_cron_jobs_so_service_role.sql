-- Item 786 da auditoria de 14/12 (C-banco §3.1): `resume_cron_job` chamava
-- `cron.schedule(p_job_name, p_schedule, p_command)` -- SQL ARBITRARIO vindo do
-- chamador, executado dentro de funcao SECURITY DEFINER. Com o EXECUTE padrao
-- para PUBLIC, qualquer usuario logado agendava um comando que roda como o dono
-- da funcao: controle total dos dados.
--
-- Fechamento sem quebrar nada: o corpo passa a aceitar SO o nome do job. A
-- agenda e o comando dos nossos jobs continuam na propria tabela `cron.job`,
-- entao "retomar" volta a ser `cron.alter_job(job_id, active := true)` -- nao ha
-- mais parametro livre de SQL. As duas funcoes ganham `SET search_path`, deixa de
-- ser executavel por PUBLIC/anon/authenticated e so `service_role` (backend,
-- cron e operacao) pode chama-las.
--
-- As assinaturas antigas de 3 e 1 argumentos saem com DROP: sem isso o Postgres
-- mantem as antigas vivas (CREATE OR REPLACE so troca a de mesma assinatura) e a
-- superficie de ataque continuaria aberta.

DROP FUNCTION IF EXISTS public.resume_cron_job(text, text, text);
DROP FUNCTION IF EXISTS public.pause_cron_job(text);

CREATE OR REPLACE FUNCTION public.pause_cron_job(p_job_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_pausados INT;
BEGIN
  UPDATE cron.job
     SET active = false
   WHERE jobname = p_job_name;

  GET DIAGNOSTICS v_pausados = ROW_COUNT;
  IF v_pausados = 0 THEN
    RAISE WARNING 'Cron job % nao encontrado', p_job_name;
    RETURN FALSE;
  END IF;
  RETURN TRUE;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Failed to pause cron job %: %', p_job_name, SQLERRM;
    RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.resume_cron_job(p_job_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_retomados INT;
BEGIN
  -- Sem p_schedule/p_command: a agenda e o comando gravados no job continuam
  -- valendo. SQL novo so entra por migration, nunca por chamada de usuario.
  UPDATE cron.job
     SET active = true
   WHERE jobname = p_job_name;

  GET DIAGNOSTICS v_retomados = ROW_COUNT;
  IF v_retomados = 0 THEN
    RAISE WARNING 'Cron job % nao encontrado', p_job_name;
    RETURN FALSE;
  END IF;
  RETURN TRUE;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Failed to resume cron job %: %', p_job_name, SQLERRM;
    RETURN FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.pause_cron_job(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resume_cron_job(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pause_cron_job(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.resume_cron_job(TEXT) TO service_role;

COMMENT ON FUNCTION public.pause_cron_job(TEXT) IS 'Pausa (active=false) um cron job pelo nome. So service_role (item 786).';
COMMENT ON FUNCTION public.resume_cron_job(TEXT) IS 'Retoma (active=true) um cron job pelo nome, mantendo a agenda gravada. So service_role (item 786).';