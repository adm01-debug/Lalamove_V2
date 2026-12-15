-- Item 786 da auditoria de orfaos e pendencias (14/12/2026).
--
-- `pause_cron_job` e `resume_cron_job` nasceram em 20251226010001_configure_pg_cron
-- como SECURITY DEFINER sem `SET search_path` e sem GRANT restrito. A heranca do
-- EXECUTE padrao para PUBLIC vale para qualquer papel, e `resume_cron_job` aceita
-- `p_schedule` e `p_command` arbitrarios: quem alcancasse a funcao agendava SQL
-- rodando com os privilegios do dono da funcao (superuser do banco).
--
-- Producao nao tem nenhuma das duas (consultado em pg_proc em 15/12/2026); o furo
-- aparece no banco recriado pelo replay das migrations. Nenhum codigo do repo
-- chama as funcoes (grep em src/, supabase/ e scripts/), entao endurecer nao
-- muda comportamento: o cron real e gerido pelas migrations.

CREATE OR REPLACE FUNCTION public.pause_cron_job(p_job_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  PERFORM cron.unschedule(p_job_name);
  RAISE NOTICE 'Cron job % paused', p_job_name;
  RETURN TRUE;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Failed to pause cron job %: %', p_job_name, SQLERRM;
    RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.resume_cron_job(
  p_job_name TEXT,
  p_schedule TEXT,
  p_command TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  PERFORM cron.schedule(p_job_name, p_schedule, p_command);
  RAISE NOTICE 'Cron job % resumed', p_job_name;
  RETURN TRUE;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Failed to resume cron job %: %', p_job_name, SQLERRM;
    RETURN FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.pause_cron_job(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resume_cron_job(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.pause_cron_job(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.resume_cron_job(TEXT, TEXT, TEXT) TO service_role;

COMMENT ON FUNCTION public.pause_cron_job IS 'Pausa um cron job específico (service_role)';
COMMENT ON FUNCTION public.resume_cron_job IS 'Retoma um cron job pausado (service_role)';