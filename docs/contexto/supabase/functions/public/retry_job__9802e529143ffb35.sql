CREATE OR REPLACE FUNCTION public.retry_job(p_job_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_status text;
BEGIN
  -- admin e manager: sao os papeis que enxergam a fila e decidem reenviar.
  IF NOT (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  ) THEN
    RETURN jsonb_build_object('retried', false, 'reason', 'sem_permissao');
  END IF;

  SELECT status INTO v_status FROM public.job_queue WHERE id = p_job_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('retried', false, 'reason', 'nao_encontrado');
  END IF;

  -- Job em andamento nao e reenviado: duplicaria o trabalho do job-worker.
  IF v_status NOT IN ('FAILED', 'CANCELLED') THEN
    RETURN jsonb_build_object('retried', false, 'reason', 'em_andamento', 'status', v_status);
  END IF;

  UPDATE public.job_queue
     SET status        = 'PENDING',
         attempts      = 0,
         error_message = NULL,
         error_stack   = NULL,
         completed_at  = NULL,
         next_retry_at = now(),
         updated_at    = now()
   WHERE id = p_job_id;

  RETURN jsonb_build_object('retried', true, 'status', 'PENDING');
END;
$function$
