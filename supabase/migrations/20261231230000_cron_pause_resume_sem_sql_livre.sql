-- Item 786 da auditoria de 14/12 (C-banco §3.1): as funcoes de pausar e
-- retomar cron job nasceram em 20251226010001_configure_pg_cron como
-- SECURITY DEFINER, sem `SET search_path` e sem GRANT restrito. `resume_cron_job`
-- aceita `p_schedule` e `p_command` arbitrarios e executa `cron.schedule(...)`:
-- quem alcancasse a funcao agendava SQL rodando como o dono dela. O EXECUTE
-- padrao para PUBLIC vale para qualquer papel, inclusive `anon` da API
-- (`/rest/v1/rpc/resume_cron_job`).
--
-- Fechamento sem quebrar nada: o corpo passa a aceitar SO o nome do job. A
-- agenda e o comando gravados continuam na propria tabela `cron.job`, entao
-- "pausar" e `active = false` e "retomar" e `active = true` -- nao ha mais
-- parametro livre de SQL, e a agenda do job nao se perde.
--
-- Sem chamador no repo (`src/`, `supabase/functions/`, `scripts/`): endurecer a
-- permissao e trocar a assinatura nao muda comportamento de nenhuma tela.
--
-- As assinaturas antigas saem com DROP: CREATE OR REPLACE so troca funcao de
-- mesma assinatura, e manter a de (text, text, text) deixaria a superficie
-- aberta.

DROP FUNCTION IF EXISTS public.resume_cron_job(text, text, text);
DROP FUNCTION IF EXISTS public.pause_cron_job(text);

CREATE FUNCTION public.pause_cron_job(p_job_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_afetados INT;
BEGIN
  UPDATE cron.job SET active = false WHERE jobname = p_job_name;
  GET DIAGNOSTICS v_afetados = ROW_COUNT;
  IF v_afetados = 0 THEN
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

CREATE FUNCTION public.resume_cron_job(p_job_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_afetados INT;
BEGIN
  -- Sem p_schedule/p_command: a agenda e o comando gravados no job continuam
  -- valendo. SQL novo entra por migration, nunca por chamada de usuario.
  UPDATE cron.job SET active = true WHERE jobname = p_job_name;
  GET DIAGNOSTICS v_afetados = ROW_COUNT;
  IF v_afetados = 0 THEN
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

COMMENT ON FUNCTION public.pause_cron_job(TEXT) IS
  'Pausa (active=false) um cron job pelo nome. So service_role (item 786).';
COMMENT ON FUNCTION public.resume_cron_job(TEXT) IS
  'Retoma (active=true) um cron job pelo nome, mantendo a agenda gravada. So service_role (item 786).';
