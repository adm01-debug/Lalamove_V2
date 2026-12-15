-- Item 857 (auditoria 14/12) — a tela /job-queue e do manager, mas o reprocessa
-- exigia admin e o "enfileirar job" nao existia: `useAddJob` fazia INSERT direto
-- em `job_queue` (policy de escrita e so do service_role) e nunca era chamado,
-- porque o tipo do formulario ('sync_bitrix24','cleanup') nem existe no CHECK
-- de `job_queue.type` (20261221103500) — o insert falharia com 23514.
--
-- Aqui:
--   1. `retry_job` passa a aceitar admin OU manager, igual a policy de SELECT
--      "Managers and admins view jobs" (20261129170000).
--   2. `enfileirar_job` cria o job com tipo validado contra a lista do worker,
--      registrando `created_by`.

CREATE OR REPLACE FUNCTION public.retry_job(p_job_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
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
$fn$;

COMMENT ON FUNCTION public.retry_job(uuid) IS
  'Reenvio manual da tela Fila de Jobs: reinicia job FAILED/CANCELLED (attempts=0) para PENDING. Admin e manager.';

CREATE OR REPLACE FUNCTION public.enfileirar_job(
  p_type text,
  p_payload jsonb,
  p_priority integer DEFAULT 5,
  p_max_attempts integer DEFAULT 3
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_tipos text[] := ARRAY['webhook','notification','evaluation','bitrix_sync','email','whatsapp','slack',
                           'lalamove_sync','pod_fetch','geo_backfill','route_plan','eta_refresh',
                           'message_fallback','bitrix_activity'];
  v_id uuid;
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  ) THEN
    RETURN jsonb_build_object('created', false, 'reason', 'sem_permissao');
  END IF;

  -- Lista identica ao CHECK de job_queue.type (20261221103500): falhar aqui com
  -- mensagem clara e melhor que o 23514 chegar sem contexto no painel.
  IF NOT (p_type = ANY (v_tipos)) THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_invalido', 'type', p_type);
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RETURN jsonb_build_object('created', false, 'reason', 'payload_invalido');
  END IF;

  INSERT INTO public.job_queue (type, payload, priority, max_attempts, created_by)
  VALUES (p_type, p_payload, COALESCE(p_priority, 5), COALESCE(p_max_attempts, 3), auth.uid())
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('created', true, 'id', v_id);
END;
$fn$;

COMMENT ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) IS
  'Enfileira um job pela tela Fila de Jobs (admin/manager). Tipo validado contra a lista do job-worker.';

REVOKE ALL ON FUNCTION public.retry_job(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.retry_job(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) TO authenticated, service_role;
