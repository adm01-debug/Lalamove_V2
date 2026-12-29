-- ============================================================================
-- Desligamento do Bitrix24 — parte final (banco)
-- ----------------------------------------------------------------------------
-- Substitutos ja entregues:
--   * UI legada do Bitrix24 removida do front (#1664);
--   * edges/filas/contratos do Bitrix24 removidos do backend (#1665);
--   * alertas de colaborador saem pelo Zapp Web (notify_zapp_message /
--     notify_zapp_group) desde 20261229000000 e 20261231100000;
--   * timeline do pedido vive em lalamove_status_history e o ledger de
--     mensagens em notification_messages.
--
-- Esta migration APENAS desliga o que ainda disparava o Bitrix24 (triggers,
-- funcoes, crons e a whitelist de enfileirar_job). Nao apaga tabela nem
-- coluna historica: dados de bitrix24_* e as colunas legadas ficam
-- preservados para conferencia do dono. A remocao fisica (DROP) fica para
-- uma migration propria, depois de conferir em producao que nao ha linha
-- pendente.
--
-- Idempotente (IF EXISTS / CREATE OR REPLACE) e compativel com
-- 20261221150000_descomissiona_bitrix24.sql (que remove fisicamente tabelas e
-- colunas): se aquela rodar antes, esta nao falha em objeto ja removido.
-- ============================================================================

-- 1. Triggers que ainda chamavam o Bitrix24
DROP TRIGGER IF EXISTS on_order_status_change_sync_bitrix24 ON public.lalamove_orders;
DROP TRIGGER IF EXISTS trg_bitrix_activity_mensagem ON public.notification_messages;

-- 2. Funcoes do fluxo Bitrix24
DROP FUNCTION IF EXISTS public.trigger_bitrix24_sync();
DROP FUNCTION IF EXISTS public.enfileirar_atividade_bitrix24();
DROP FUNCTION IF EXISTS public.devolver_bitrix24_sync_travado(integer);

-- 3. Crons que chamavam edge do Bitrix24
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'bitrix24-process-queue-drain') THEN
    PERFORM cron.unschedule('bitrix24-process-queue-drain');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'bitrix24_rotate_tokens_hourly') THEN
    PERFORM cron.unschedule('bitrix24_rotate_tokens_hourly');
  END IF;
END $$;

-- 4. Tokens OAuth do Bitrix24 nao podem mais ser lidos pela API (a tabela fica
--    preservada apenas para auditoria do dono; service_role mantem acesso).
--    Se 20261221150000 ja tiver removido a tabela, pula sem erro.
DO $$
BEGIN
  IF to_regclass('public.bitrix24_tokens') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON TABLE public.bitrix24_tokens FROM PUBLIC, anon, authenticated';
  END IF;
END $$;

-- 5. enfileirar_job deixa de aceitar os tipos do Bitrix24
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
  v_tipos text[] := ARRAY['webhook','notification','evaluation','email','whatsapp','slack',
                           'lalamove_sync','pod_fetch','geo_backfill','route_plan','eta_refresh',
                           'message_fallback'];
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

  -- 20261221153101: bitrix_sync e bitrix_activity sairam do whitelist junto
  -- com o desligamento do Bitrix24.
  IF NOT (p_type = ANY (v_tipos)) THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_invalido', 'type', p_type);
  END IF;

  IF p_type = ANY (v_tipos_so_admin) AND NOT v_eh_admin THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_requer_admin', 'type', p_type);
  END IF;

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
  'Enfileira job em job_queue. 20261221153101: Bitrix24 desligado (tipos bitrix_sync/bitrix_activity recusados); tipos de envio externo exigem admin; priority e max_attempts limitados a 1..10.';

REVOKE ALL ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) TO service_role;
