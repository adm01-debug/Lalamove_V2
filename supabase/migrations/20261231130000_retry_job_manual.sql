-- Retry manual da Fila de Jobs: o botao "Retry" da tela so aparece em job
-- FAILED e chamava `mark_job_failed`, que (a) so aceita status PROCESSING/PENDING
-- (`WHERE status IN (...)`, devolvia false para FAILED) e (b) tem EXECUTE revogado
-- de `authenticated`. Resultado em producao: o operador apertava Retry e recebia
-- "Este job nao esta mais aguardando processamento" - sem nunca conseguir
-- reenviar o job. `mark_job_failed` continua como esta: ela e do job-worker.
--
-- Aqui a RPC e propria do painel: exige admin, aceita apenas job encerrado por
-- falha ou cancelamento, e reinicia o ciclo (attempts = 0) - que e o significado
-- de "reenviar" na tela.

CREATE OR REPLACE FUNCTION public.retry_job(p_job_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_status text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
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
$fn$;

COMMENT ON FUNCTION public.retry_job(uuid) IS
  'Reenvio manual da tela Fila de Jobs: reinicia job FAILED/CANCELLED (attempts=0) para PENDING. So admin.';

REVOKE ALL ON FUNCTION public.retry_job(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.retry_job(uuid) TO authenticated, service_role;
