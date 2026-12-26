CREATE OR REPLACE FUNCTION public.cleanup_old_jobs(p_days_old integer DEFAULT 30)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE v integer;
BEGIN
  DELETE FROM job_queue
   WHERE (status IN ('COMPLETED','CANCELLED') AND created_at < now() - (p_days_old || ' days')::interval)
      OR (status = 'FAILED' AND dead_lettered_at IS NULL AND created_at < now() - (p_days_old || ' days')::interval)
      OR (status = 'FAILED' AND dead_lettered_at IS NOT NULL
          AND dead_lettered_at < now() - (GREATEST(p_days_old, 180) || ' days')::interval);
  GET DIAGNOSTICS v = ROW_COUNT; RETURN v;
END; $function$
