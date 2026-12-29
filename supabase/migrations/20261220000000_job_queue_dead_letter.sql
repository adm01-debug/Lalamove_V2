-- Item 716 (auditoria 14dez) -- Dead Letter Queue (DLQ) para jobs esgotados.
--
-- Antes: ao esgotar max_attempts, mark_job_failed deixava o job em FAILED sem marca
-- nenhuma; cleanup_old_jobs apagava FAILED em 30 dias junto com COMPLETED/CANCELLED.
-- Nao dava para separar "esgotou, precisa de olho humano" nem guardar o motivo final.
--
-- Depois: todo job esgotado fica marcado (dead_lettered_at + dead_letter_reason) e a
-- tela Fila de Jobs ganha o filtro "Esgotados (DLQ)" (status FAILED + dead_lettered_at
-- preenchido). O retry manual (retry_job) ja aceita FAILED e o job volta a PENDING;
-- a marca continua no historico, mas a consulta da DLQ exige status = 'FAILED'.
-- cleanup_old_jobs guarda job de DLQ por no minimo 180 dias.
--
-- Nao redefine retry_job: a versao vigente e a de 20270101000000 (admin e manager).

ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS dead_lettered_at timestamptz;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS dead_letter_reason text;

COMMENT ON COLUMN public.job_queue.dead_lettered_at IS
  'Quando o job esgotou max_attempts e entrou na dead letter queue (status FAILED). NULL = falha comum.';
COMMENT ON COLUMN public.job_queue.dead_letter_reason IS
  'Ultimo erro que levou o job a esgotar as tentativas (motivo da entrada na DLQ).';

-- Jobs que ja estavam em FAILED antes desta migration passam a ser DLQ.
UPDATE public.job_queue
   SET dead_lettered_at = COALESCE(dead_lettered_at, completed_at, updated_at, created_at),
       dead_letter_reason = COALESCE(dead_letter_reason, error_message)
 WHERE status = 'FAILED'
   AND dead_lettered_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_job_queue_dead_letter
  ON public.job_queue (dead_lettered_at DESC) WHERE dead_lettered_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.mark_job_failed(p_job_id uuid, p_error_message text, p_error_stack text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_job record; v_backoff integer;
BEGIN
  SELECT * INTO v_job FROM job_queue WHERE id=p_job_id AND status IN ('PROCESSING','PENDING');
  IF NOT FOUND THEN RETURN false; END IF;
  v_job.attempts := v_job.attempts + 1;
  IF v_job.attempts >= v_job.max_attempts THEN
    UPDATE job_queue SET status='FAILED', attempts=v_job.attempts, error_message=p_error_message,
      error_stack=p_error_stack, completed_at=now(), dead_lettered_at=now(),
      dead_letter_reason=p_error_message, updated_at=now() WHERE id=p_job_id;
  ELSE
    v_backoff := POWER(2, v_job.attempts)::integer;
    UPDATE job_queue SET status='PENDING', attempts=v_job.attempts, error_message=p_error_message,
      error_stack=p_error_stack, next_retry_at = now() + (v_backoff || ' seconds')::interval, updated_at=now()
      WHERE id=p_job_id;
  END IF;
  RETURN true;
END; $$;

COMMENT ON FUNCTION public.mark_job_failed(uuid,text,text) IS
  'Registra falha do job: reenfileira com backoff exponencial ou, esgotando max_attempts, entra na DLQ (FAILED + dead_lettered_at/reason).';

CREATE OR REPLACE FUNCTION public.cleanup_old_jobs(p_days_old integer DEFAULT 30)
RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v integer;
BEGIN
  DELETE FROM job_queue
   WHERE (status IN ('COMPLETED','CANCELLED') AND created_at < now() - (p_days_old || ' days')::interval)
      OR (status = 'FAILED' AND dead_lettered_at IS NULL AND created_at < now() - (p_days_old || ' days')::interval)
      OR (status = 'FAILED' AND dead_lettered_at IS NOT NULL
          AND dead_lettered_at < now() - (GREATEST(p_days_old, 180) || ' days')::interval);
  GET DIAGNOSTICS v = ROW_COUNT; RETURN v;
END; $$;

COMMENT ON FUNCTION public.cleanup_old_jobs(integer) IS
  'Remove jobs finalizados antigos. Job da DLQ (FAILED com dead_lettered_at) fica no minimo 180 dias para triagem.';