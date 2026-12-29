-- GERADO por supabase/tests/run.sh — get_next_jobs real de 20261122120200_job_queue_system.sql.
DROP FUNCTION IF EXISTS public.get_next_jobs(integer, text[]);
CREATE OR REPLACE FUNCTION public.get_next_jobs(p_limit integer DEFAULT 10, p_types text[] DEFAULT NULL)
RETURNS SETOF public.job_queue LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RETURN QUERY
  SELECT * FROM job_queue
  WHERE status = 'PENDING'
    AND (next_retry_at IS NULL OR next_retry_at <= now())
    AND (p_types IS NULL OR type = ANY(p_types))
  ORDER BY priority DESC, created_at ASC
  LIMIT p_limit FOR UPDATE SKIP LOCKED;
END; $$;
