CREATE OR REPLACE FUNCTION public.pause_cron_job(p_job_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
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
$function$
