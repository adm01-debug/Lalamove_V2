CREATE OR REPLACE FUNCTION public.resume_cron_job(p_job_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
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
$function$
