-- Reconcilia `enfileirar_job` depois que a 20270105091000 voltou a versao de 4
-- argumentos (hardening por papel) em cima da 20261219120000.
--
-- Causa: as duas usam CREATE OR REPLACE com lista de argumentos diferente, o que
-- cria uma SOBRECARGA em vez de substituir. Com as duas no banco, a chamada da
-- tela (5 argumentos: type, payload, priority, max_attempts, run_at) casava com a
-- versao de 4 e o Postgres respondia 42883 "function ... does not exist" —
-- agendar job e o aviso de desfecho ficaram inutilizaveis por completo.
--
-- Esta migration reaplica o corpo com as garantias das DUAS: papel admin/manager,
-- tipos de envio externo so admin, clamp 1..10, trava de SSRF em metadata.webhook_url
-- (20261219140000), p_run_at -> next_retry_at e p_metadata -> metadata.
-- Depois derruba as sobrecargas antigas para sobrar uma assinatura, evitando que
-- uma chamada ambigua escolha a versao sem as travas.
--
-- Idempotente. Sem DROP de tabela/coluna e sem perda de dado.
-- Corpo identico ao vigente na producao (20270105091000): papel admin/manager,
-- tipos de envio externo so admin, clamp 1..10 em prioridade e tentativas.
-- Unica diferenca: aceita p_run_at e grava em next_retry_at.
CREATE OR REPLACE FUNCTION public.enfileirar_job(
  p_type text,
  p_payload jsonb,
  p_priority integer DEFAULT 5,
  p_max_attempts integer DEFAULT 3,
  p_run_at timestamptz DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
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
  VALUES (
    p_type,
    p_payload,
    LEAST(GREATEST(COALESCE(p_priority, 5), 1), 10),
    LEAST(GREATEST(COALESCE(p_max_attempts, 3), 1), 10),
    auth.uid(),
    COALESCE(p_metadata, '{}'::jsonb),
    p_run_at
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('created', true, 'id', v_id);
END;
$function$;

DROP FUNCTION IF EXISTS public.enfileirar_job(text, jsonb, integer, integer);

COMMENT ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz) IS
  'Enfileira job em job_queue. 20270105091000: tipos de envio externo exigem admin; priority e max_attempts limitados a 1..10. p_run_at (opcional) agenda o job para o futuro (next_retry_at).';

-- enfileirar_job e ferramenta operacional (gerente/admin): anon nunca teve
-- motivo para enfileirar job. Grants iguais aos vigentes em producao.
REVOKE ALL ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz) FROM PUBLIC, anon;

-- Sobrecarga de 4 argumentos (20270105091000): some depois que a de 6 esta no
-- lugar, senao `enfileirar_job('x','{}'::jsonb)` fica ambiguo entre as duas.
DROP FUNCTION IF EXISTS public.enfileirar_job(text, jsonb, integer, integer);

-- Reafirma grants na assinatura vigente (idempotente).
REVOKE ALL ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) TO service_role;
