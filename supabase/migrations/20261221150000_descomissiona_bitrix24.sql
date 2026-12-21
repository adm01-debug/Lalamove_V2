-- Descomissionamento do Bitrix24 ------------------------------------------------
-- O Bitrix24 nunca operou em producao: `bitrix24_activities`, `bitrix24_spa_sync`,
-- `bitrix24_sync` e `bitrix24_tokens` estao vazias (0 linhas), nenhum pedido tem
-- `bitrix24_deal_id` preenchido e nenhuma configuracao de alerta tem
-- `bitrix24_user_ids`/`notify_bitrix24_task`. A unica tabela com conteudo e
-- `bitrix24_stage_mappings` (2 linhas de mapeamento de etapa), e mesmo ela nao
-- tem consumidor desde que `bitrix24-spa-sync` saiu do repositorio.
--
-- O substituto ja esta no ar: aviso interno sai por WhatsApp (Zapp Web) e a
-- linha do tempo do pedido e o historico em `notification_messages`. As edges,
-- a tela e os helper foram removidos em `chore(bitrix)` deste mesmo lote.
--
-- Ordem obrigatoria desta migration:
--   1. arquivar o que existe (nada se perde, mesmo sendo 2 linhas);
--   2. desagendar o cron que consulta `bitrix24_sync` (ele quebraria no DROP);
--   3. soltar triggers/funcoes;
--   4. recriar as views SEM `bitrix24_deal_id` (a view nao pode sobreviver a
--      coluna que ela seleciona);
--   5. dropar colunas e tabelas;
--   6. fechar os CHECKs que aceitavam valores mortos.
--
-- Convivencia com `20261221153101_desliga_bitrix24.sql` (#1665): aquela roda
-- primeiro e so desliga (triggers, funcoes, crons, whitelist de
-- `enfileirar_job`, REVOKE em `bitrix24_tokens`), sem DROP. Esta completa e e
-- idempotente: todo DROP usa IF EXISTS, os arquivos passam por to_regclass e o
-- `enfileirar_job` recriado e identico ao da 153101 (mesma assinatura, mesma
-- whitelist de 12 tipos, mesmas guardas de papel).

-- 1. Arquivo do legado ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bitrix24_legado_arquivado (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tabela text NOT NULL,
  dados jsonb NOT NULL,
  arquivado_em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bitrix24_legado_arquivado ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bitrix24_legado_arquivado FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.bitrix24_legado_arquivado TO service_role;

COMMENT ON TABLE public.bitrix24_legado_arquivado IS
  'Conteudo das tabelas bitrix24_* no momento do descomissionamento (2026-12). Guarda historica: nada no app le esta tabela.';

DO $$
BEGIN
  IF to_regclass('public.bitrix24_stage_mappings') IS NOT NULL THEN
    INSERT INTO public.bitrix24_legado_arquivado (tabela, dados)
    SELECT 'bitrix24_stage_mappings', COALESCE(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
      FROM public.bitrix24_stage_mappings t;
  END IF;

  IF to_regclass('public.bitrix24_activities') IS NOT NULL THEN
    INSERT INTO public.bitrix24_legado_arquivado (tabela, dados)
    SELECT 'bitrix24_activities', COALESCE(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
      FROM public.bitrix24_activities t;
  END IF;

  IF to_regclass('public.bitrix24_spa_sync') IS NOT NULL THEN
    INSERT INTO public.bitrix24_legado_arquivado (tabela, dados)
    SELECT 'bitrix24_spa_sync', COALESCE(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
      FROM public.bitrix24_spa_sync t;
  END IF;

  IF to_regclass('public.bitrix24_sync') IS NOT NULL THEN
    INSERT INTO public.bitrix24_legado_arquivado (tabela, dados)
    SELECT 'bitrix24_sync', COALESCE(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
      FROM public.bitrix24_sync t;
  END IF;
END;
$$;

-- bitrix24_tokens guarda segredo: em vez de copiar os valores para o arquivo,
-- a propria tabela passa a ser o arquivo (renomeada, fechada para a API). Se a
-- 20261221153101 rodar antes, ela sozinha ja fez o REVOKE; aqui fecha de novo.
DO $$
BEGIN
  IF to_regclass('public.bitrix24_tokens') IS NOT NULL
     AND to_regclass('public.bitrix24_legado_tokens') IS NULL THEN
    EXECUTE 'ALTER TABLE public.bitrix24_tokens RENAME TO bitrix24_legado_tokens';
  END IF;
  IF to_regclass('public.bitrix24_legado_tokens') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON TABLE public.bitrix24_legado_tokens FROM PUBLIC, anon, authenticated';
  END IF;
END $$;

-- 2. Cron ----------------------------------------------------------------------
-- `bitrix24-process-queue-drain` consulta `bitrix24_sync` no proprio WHERE; sem
-- o unschedule o DROP TABLE deixaria um job que falha a cada 5 minutos.
DO $$
BEGIN
  IF to_regprocedure('cron.unschedule(text)') IS NOT NULL THEN
    PERFORM cron.unschedule('bitrix24_rotate_tokens_hourly')
     WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'bitrix24_rotate_tokens_hourly');
    PERFORM cron.unschedule('bitrix24-process-queue-drain')
     WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'bitrix24-process-queue-drain');
  END IF;
END;
$$;

-- 3. Triggers e funcoes --------------------------------------------------------
DROP TRIGGER IF EXISTS trg_bitrix_activity_mensagem ON public.notification_messages;
DROP TRIGGER IF EXISTS on_order_status_change_sync_bitrix24 ON public.lalamove_orders;

DROP FUNCTION IF EXISTS public.enfileirar_atividade_bitrix24();
DROP FUNCTION IF EXISTS public.trigger_bitrix24_sync();
DROP FUNCTION IF EXISTS public.devolver_bitrix24_sync_travado(integer);

-- 4. Views sem a coluna morta --------------------------------------------------
-- Recriadas a partir de 20260315204037 (mesma lista de colunas, mesmo
-- `security_invoker = true`), apenas sem `bitrix24_deal_id`. O DROP leva junto
-- os GRANTs, entao o SELECT para `authenticated` volta explicitamente.
DROP VIEW IF EXISTS public.orders_safe_view;
DROP VIEW IF EXISTS public.orders_operator_view;

CREATE VIEW public.orders_safe_view
WITH (security_invoker = true)
AS SELECT id,
    lalamove_id,
    status,
    vehicle_type,
    customer_name,
    CASE
        WHEN (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)) THEN customer_phone
        ELSE '***RESTRITO***'::text
    END AS customer_phone,
    pickup_address,
    delivery_address,
    total_cost,
    currency,
    scheduled_at,
    estimated_delivery,
    actual_delivery,
    driver_id,
    share_link,
    tags,
    metadata,
    internal_notes,
    internal_order_id,
    internal_status,
    department,
    cost_center,
    quotation_id,
    is_urgent,
    outcome,
    delay_minutes,
    custom_rating,
    distance_meters,
    duration_minutes,
    pickup_latitude,
    pickup_longitude,
    delivery_latitude,
    delivery_longitude,
    created_at,
    updated_at
   FROM lalamove_orders;

CREATE VIEW public.orders_operator_view
WITH (security_invoker = true)
AS SELECT id,
    lalamove_id,
    status,
    pickup_address,
    delivery_address,
    CASE
        WHEN (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)) THEN customer_phone
        ELSE '***RESTRITO***'::text
    END AS customer_phone,
    customer_name,
    vehicle_type,
    total_cost,
    currency,
    scheduled_at,
    estimated_delivery,
    actual_delivery,
    driver_id,
    is_urgent,
    outcome,
    delay_minutes,
    duration_minutes,
    distance_meters,
    tags,
    department,
    cost_center,
    internal_status,
    internal_order_id,
    share_link,
    internal_notes,
    custom_rating,
    quotation_id,
    pickup_latitude,
    pickup_longitude,
    delivery_latitude,
    delivery_longitude,
    metadata,
    created_at,
    updated_at
   FROM lalamove_orders;

REVOKE ALL ON public.orders_safe_view FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.orders_operator_view FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.orders_safe_view TO authenticated;
GRANT SELECT ON public.orders_operator_view TO authenticated;
GRANT ALL ON public.orders_safe_view TO service_role;
GRANT ALL ON public.orders_operator_view TO service_role;

-- 5. Colunas e tabelas ---------------------------------------------------------
ALTER TABLE public.lalamove_orders DROP COLUMN IF EXISTS bitrix24_deal_id;
ALTER TABLE public.alert_configurations DROP COLUMN IF EXISTS bitrix24_user_ids;
ALTER TABLE public.alert_configurations DROP COLUMN IF EXISTS notify_bitrix24_task;

DROP TABLE IF EXISTS public.bitrix24_activities CASCADE;
DROP TABLE IF EXISTS public.bitrix24_spa_sync CASCADE;
DROP TABLE IF EXISTS public.bitrix24_stage_mappings CASCADE;
DROP TABLE IF EXISTS public.bitrix24_sync CASCADE;
-- bitrix24_tokens nao e dropada: virou public.bitrix24_legado_tokens (passo 1).
DROP TABLE IF EXISTS public.bitrix24_tokens CASCADE;

-- 6. CHECKs --------------------------------------------------------------------
-- Espelha JobType de supabase/functions/job-worker/index.ts.
ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_type_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_type_check
  CHECK (type IN ('webhook','notification','evaluation','email','whatsapp','slack','lalamove_sync','pod_fetch',
                  'geo_backfill','route_plan','eta_refresh','message_fallback'));

COMMENT ON CONSTRAINT job_queue_type_check ON public.job_queue IS
  'Espelha JobType em supabase/functions/job-worker/index.ts.';

-- Mesma lista de 20260712221144 menos 'bitrix24', que nao tem despacho.
ALTER TABLE public.alert_configurations
  DROP CONSTRAINT IF EXISTS alert_configurations_fallback_channel_valid;
ALTER TABLE public.alert_configurations
  ADD CONSTRAINT alert_configurations_fallback_channel_valid
  CHECK (fallback_channel IS NULL OR fallback_channel IN ('whatsapp','email','slack','sms','n8n'));

-- 7. `enfileirar_job` sem os tipos mortos --------------------------------------
-- CREATE OR REPLACE com o corpo de 20270105091000, so trocando a lista de tipos
-- aceitos (bitrix_sync/bitrix_activity saem; o CHECK acima os recusaria).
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

  -- Lista identica ao CHECK de job_queue.type (secao 6): falhar aqui com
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
  'Enfileira job em job_queue. 20270105091000: tipos de envio externo (webhook, notification, email, whatsapp, slack) exigem admin; priority e max_attempts limitados a 1..10. 20261221150000: tipos bitrix removidos.';

REVOKE ALL ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer) TO service_role;
