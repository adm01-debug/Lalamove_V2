-- Achado da revisao do coordenador (15/12): `enfileirar_job` entregava ao gerente
-- o poder de disparo dos workers.
-- ----------------------------------------------------------------------------
-- A funcao aceita `admin OR manager` e qualquer payload-objeto em qualquer tipo.
-- Mas o `job-worker` executa os jobs com chave de servico, e alguns tipos repassam
-- destinatario e texto LIVRES do payload para uma edge que envia de verdade:
--
--   email/whatsapp/slack -> processChannelNotification (index.ts:263-303), que faz
--                           recipient = payload.recipient ?? email ?? phone e
--                           message   = payload.message ?? body;
--   webhook              -> processWebhook (:92) repassa o payload inteiro para
--                           evaluate-driver;
--   notification         -> processNotification (:129) repassa o payload inteiro
--                           para send-notification.
--
-- Ou seja: quem tem papel `manager` podia mandar e-mail/WhatsApp/slack e chamar
-- webhook arbitrario em nome do sistema. Esses 5 tipos passam a ser so de `admin`.
-- Os demais exigem id de entidade e nao carregam destinatario — continuam com
-- `manager`.
--
-- `p_max_attempts` nao tinha teto: 1e9 tentativas de um job que sempre falha
-- viram laco infinito consumindo invocacao de edge. Teto de 10.
--
-- RLS: `job_queue` tem RLS ligada e NENHUMA policy de INSERT (so SELECT para
-- admin/manager e ALL para service_role) — a RPC e o unico caminho de escrita
-- para usuario. Endurecer aqui fecha o furo sem quebrar a tela.
--
-- Idempotente: CREATE OR REPLACE, mesma assinatura; grants inalterados.
CREATE OR REPLACE FUNCTION public.enfileirar_job(
  p_type text,
  p_payload jsonb,
  p_priority integer DEFAULT 5,
  p_max_attempts integer DEFAULT 3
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

  -- Lista identica ao CHECK de job_queue.type (20261221103500): falhar aqui com
  -- mensagem clara e melhor que o 23514 chegar sem contexto no painel.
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

  INSERT INTO public.job_queue (type, payload, priority, max_attempts, created_by)
  VALUES (
    p_type,
    p_payload,
    LEAST(GREATEST(COALESCE(p_priority, 5), 1), 10),
    LEAST(GREATEST(COALESCE(p_max_attempts, 3), 1), 10),
    auth.uid()
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('created', true, 'id', v_id);
END;
$function$;

COMMENT ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) IS
  'Enfileira job em job_queue. 20270105091000: tipos de envio externo (webhook, notification, email, whatsapp, slack) exigem admin; priority e max_attempts limitados a 1..10.';

-- Least privilege: o CREATE OR REPLACE acima nao traz o REVOKE que o guard
-- exige toda SECURITY DEFINER nova a ter no mesmo arquivo. `anon` nunca teve
-- motivo para enfileirar job: a funcao e ferramenta operacional (gerente/admin).
REVOKE ALL ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) TO service_role;
