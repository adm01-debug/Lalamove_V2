-- DT-11 (item 718): jobs agendados para o futuro.
--
-- Ate aqui `add_job` nao aceitava horario: todo job nascia para a proxima
-- rodada do `process-job-queue` (pg_cron, 1 min). A coluna de agendamento ja
-- existe e ja e respeitada pelo consumidor: `get_next_jobs`
-- (20261122120200_job_queue_system.sql:94-103) filtra
-- `status = 'PENDING' AND (next_retry_at IS NULL OR next_retry_at <= now())`.
-- `mark_job_failed` usa a mesma coluna para o backoff exponencial
-- (`status='PENDING'` + `next_retry_at = now() + backoff`). Logo agendar e
-- apenas gravar `next_retry_at` no INSERT — nenhum status novo, trigger ou
-- mudanca no dispatcher e necessaria:
--   * o job agendado fica PENDING e `get_next_jobs` nao o devolve antes da
--     hora;
--   * o sweep de tentativas travadas so olha `status = 'PROCESSING' AND
--     started_at < now() - 10 min` (20261231140000_process_job_queue_stale_attempts.sql:40-48)
--     e nao toca em job PENDING agendado;
--   * o dedup (`uq_job_queue_dedup_open`, status IN ('PENDING','PROCESSING'))
--     e o SELECT de dedup do `add_job` continuam cobrindo o job agendado.
--
-- Dois pontos de entrada, ambos com `p_run_at timestamptz DEFAULT NULL`:
--   1. `add_job` — usado pelas edges (service_role) via `client.rpc('add_job')`;
--   2. `enfileirar_job` — unico caminho da tela /job-queue para usuario
--      (20270105091000_hardening_enfileirar_job_por_papel.sql).
--
-- Parametro novo no fim exige recriar a sobrecarga antiga: no Postgres
-- `CREATE OR REPLACE` com lista de argumentos diferente CRIA OUTRA funcao
-- (as de 6/4 args continuariam existindo, e as chamadas antigas cairiam nelas
-- sem p_run_at). Por isso o DROP explicito da assinatura antiga; as duas
-- versoes foram conferidas sem dependentes em `pg_depend` na producao
-- (19/12/2026). Tudo roda na mesma transacao, sem janela sem funcao.
--
-- Idempotente: rodar de novo recria as duas assinaturas novas e o DROP
-- IF EXISTS nao falha.
-- Regra 8: aplicar pelo dono via .github/workflows/apply-migrations.yml.

-- 1) add_job com p_run_at ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_job(
  p_type text,
  p_payload jsonb,
  p_priority integer DEFAULT 5,
  p_max_attempts integer DEFAULT 3,
  p_dedup_key text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_run_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_job_id uuid;
BEGIN
  IF p_dedup_key IS NOT NULL THEN
    SELECT id INTO v_job_id FROM job_queue
      WHERE dedup_key = p_dedup_key AND status IN ('PENDING','PROCESSING') LIMIT 1;
    IF v_job_id IS NOT NULL THEN RETURN v_job_id; END IF;
  END IF;
  INSERT INTO job_queue (type, payload, priority, max_attempts, dedup_key, metadata, created_by, next_retry_at)
    VALUES (p_type, p_payload, p_priority, p_max_attempts, p_dedup_key, p_metadata, auth.uid(), p_run_at)
    RETURNING id INTO v_job_id;
  RETURN v_job_id;
END; $$;

DROP FUNCTION IF EXISTS public.add_job(text,jsonb,integer,integer,text,jsonb);

COMMENT ON FUNCTION public.add_job(text, jsonb, integer, integer, text, jsonb, timestamptz) IS
  'Enfileira job em job_queue. p_run_at (opcional) agenda para o futuro gravando next_retry_at; get_next_jobs so devolve o job quando next_retry_at <= now().';

-- Least privilege: funcao nova nasceria executavel por PUBLIC/anon/authenticated
-- (default privileges de public). add_job e chamada so pelas edges
-- (service_role), como na 20261122120200.
REVOKE ALL ON FUNCTION public.add_job(text, jsonb, integer, integer, text, jsonb, timestamptz) FROM PUBLIC, anon, authenticated;

-- 2) enfileirar_job com p_run_at (tela /job-queue) ---------------------------
-- Corpo identico ao vigente na producao (20270105091000): papel admin/manager,
-- tipos de envio externo so admin, clamp 1..10 em prioridade e tentativas.
-- Unica diferenca: aceita p_run_at e grava em next_retry_at.
CREATE OR REPLACE FUNCTION public.enfileirar_job(
  p_type text,
  p_payload jsonb,
  p_priority integer DEFAULT 5,
  p_max_attempts integer DEFAULT 3,
<<<<<<< HEAD
  p_run_at timestamptz DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
=======
  p_run_at timestamptz DEFAULT NULL
>>>>>>> origin/claude/feat-fila-agendamento-e-dlq-2212-2055
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tipos text[] := ARRAY['webhook','notification','evaluation','bitrix_sync','email','whatsapp','slack',
                           'lalamove_sync','pod_fetch','geo_backfill','route_plan','eta_refresh',
                           'message_fallback','bitrix_activity'];
  -- Tipos que disparam envio externo ou URL escolhida pelo solicitante.
  v_tipos_so_admin text[] := ARRAY['webhook','notification','email','whatsapp','slack'];
  v_eh_admin boolean;
  v_eh_gerente boolean;
  v_id uuid;
BEGIN
  v_eh_admin := public.has_role(auth.uid(), 'admin'::public.app_role);
  v_eh_gerente := public.has_role(auth.uid(), 'manager'::public.app_role);

  IF NOT (v_eh_admin OR v_eh_gerente) THEN
    RETURN jsonb_build_object('created', false, 'reason', 'sem_permissao');
  END IF;

  -- Lista identica ao CHECK de job_queue.type: falhar aqui com mensagem clara
  -- e melhor que o 23514 chegar sem contexto no painel.
  IF NOT (p_type = ANY (v_tipos)) THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_invalido', 'type', p_type);
  END IF;

  IF p_type = ANY (v_tipos_so_admin) AND NOT v_eh_admin THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_requer_admin', 'type', p_type);
  END IF;

  -- `webhooks`/`notification` levam URL e corpo livre; so admin enfileira.
  IF p_type = 'webhook'
     AND jsonb_typeof(p_payload -> 'url') = 'string'
     AND NOT v_eh_admin THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_requer_admin', 'type', p_type);
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RETURN jsonb_build_object('created', false, 'reason', 'payload_invalido');
  END IF;

<<<<<<< HEAD
  IF p_metadata IS NOT NULL AND jsonb_typeof(p_metadata) <> 'object' THEN
    RETURN jsonb_build_object('created', false, 'reason', 'metadata_invalido');
  END IF;

  -- `metadata.webhook_url` escolhe o destino do aviso de desfecho (trigger de
  -- 20261219140000). Mesma trava de la: destino arbitrario so para admin. Sem
  -- isso a tela viraria SSRF pela RPC, que roda como o solicitante.
  IF NULLIF(btrim(COALESCE(p_metadata ->> 'webhook_url', '')), '') IS NOT NULL
     AND NOT v_eh_admin THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_requer_admin', 'type', p_type);
  END IF;

  INSERT INTO public.job_queue (type, payload, priority, max_attempts, created_by, metadata, next_retry_at)
=======
  INSERT INTO public.job_queue (type, payload, priority, max_attempts, created_by, next_retry_at)
>>>>>>> origin/claude/feat-fila-agendamento-e-dlq-2212-2055
  VALUES (
    p_type,
    p_payload,
    LEAST(GREATEST(COALESCE(p_priority, 5), 1), 10),
    LEAST(GREATEST(COALESCE(p_max_attempts, 3), 1), 10),
    auth.uid(),
<<<<<<< HEAD
    COALESCE(p_metadata, '{}'::jsonb),
=======
>>>>>>> origin/claude/feat-fila-agendamento-e-dlq-2212-2055
    p_run_at
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('created', true, 'id', v_id);
END;
$function$;

DROP FUNCTION IF EXISTS public.enfileirar_job(text, jsonb, integer, integer);

<<<<<<< HEAD
COMMENT ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) IS
=======
COMMENT ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz) IS
>>>>>>> origin/claude/feat-fila-agendamento-e-dlq-2212-2055
  'Enfileira job em job_queue. 20270105091000: tipos de envio externo exigem admin; priority e max_attempts limitados a 1..10. p_run_at (opcional) agenda o job para o futuro (next_retry_at).';

-- enfileirar_job e ferramenta operacional (gerente/admin): anon nunca teve
-- motivo para enfileirar job. Grants iguais aos vigentes em producao.
<<<<<<< HEAD
REVOKE ALL ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) TO service_role;
=======
REVOKE ALL ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz) TO service_role;
>>>>>>> origin/claude/feat-fila-agendamento-e-dlq-2212-2055
