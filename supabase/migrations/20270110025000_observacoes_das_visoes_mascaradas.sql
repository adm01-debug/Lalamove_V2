-- Recado do coordenador (mural 10217): o commit local d3784977a (2 migrations nunca aplicadas) tinha
-- uma frente que a #1892 nao cobria. As visoes `drivers_safe_view` e `orders_operator_view` seguem com
-- `notes`, `blacklist_reason`, `internal_notes` e `metadata` crus para operador e leitor: uma observacao
-- escrita a mao ("ligar no 11 98765-4321") entrega o telefone inteiro pela visao, mesmo com a coluna
-- `drivers.phone` e `lalamove_orders.customer_phone` mascaradas por CASE.
--
-- O QUE FAZ
--   1. `drivers_safe_view`, com as mesmas colunas e o mesmo WHERE por papel de hoje (admin, gerente,
--      operador, leitor): `notes` e `blacklist_reason` passam por `public.mascarar_telefones` para quem
--      nao e administrador nem gerente. `phone` continua com o CASE por papel.
--   2. `orders_operator_view`, idem: `internal_notes` por `public.mascarar_telefones` e `metadata` (json)
--      por `public.mascarar_telefones_json` para quem nao e administrador nem gerente. `customer_phone`
--      continua com o CASE por papel.
--   3. A conferencia falha a transacao se qualquer uma das quatro colunas voltar a sair crua abaixo de
--      administrador/gerente, ou se o WHERE por papel sumir.
--
-- O QUE NAO FAZ: nao apaga linha, nao mexe em policy, tabela, edge function nem na tela. Administrador e
-- gerente continuam vendo o texto inteiro, como antes.
--
-- Depende de `public.mascarar_telefones(text)` e `public.mascarar_telefones_json(jsonb)` (024000 e 021000).
-- Rodar de novo da o mesmo resultado.
-- Reversao: supabase/rollbacks/20270110025000_observacoes_das_visoes_mascaradas.sql

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.drivers_safe_view') IS NULL THEN
    RAISE EXCEPTION 'falta a visao drivers_safe_view';
  END IF;
  IF to_regclass('public.orders_operator_view') IS NULL THEN
    RAISE EXCEPTION 'falta a visao orders_operator_view';
  END IF;
  IF to_regprocedure('public.mascarar_telefones(text)') IS NULL THEN
    RAISE EXCEPTION 'falta public.mascarar_telefones(text): aplique antes a migration da mascara';
  END IF;
  IF to_regprocedure('public.mascarar_telefones_json(jsonb)') IS NULL THEN
    RAISE EXCEPTION 'falta public.mascarar_telefones_json(jsonb): aplique antes a migration da mascara';
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 1. drivers_safe_view: observacoes do motorista mascaradas abaixo de administrador/gerente
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.drivers_safe_view WITH (security_invoker = false) AS
 SELECT d.id,
        d.name,
        d.vehicle_type,
        d.status,
        d.rating,
        d.risk_score,
        d.risk_level,
        d.total_deliveries,
        d.completed_deliveries,
        d.failed_deliveries,
        d.cancelled_deliveries,
        d.success_rate,
        d.failure_rate,
        d.avg_delay_minutes,
        d.lalamove_id,
        d.vehicle_plate,
        d.photo_url,
        d.blacklisted,
        CASE
          WHEN d.blacklist_reason IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN d.blacklist_reason
          ELSE public.mascarar_telefones(d.blacklist_reason)
        END AS blacklist_reason,
        d.whitelisted,
        CASE
          WHEN d.notes IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN d.notes
          ELSE public.mascarar_telefones(d.notes)
        END AS notes,
        d.last_active_at,
        d.last_delivery_at,
        d.last_evaluated_at,
        d.first_seen_at,
        d.external_rating,
        d.external_success_rate,
        d.external_total_deliveries,
        d.risk_reasons,
        d.created_at,
        d.updated_at,
        CASE
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN d.phone
          ELSE '***RESTRITO***'::text
        END AS phone
   FROM public.drivers d
  WHERE has_role(auth.uid(), 'admin'::app_role)
     OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role)
     OR has_role(auth.uid(), 'viewer'::app_role);

COMMENT ON VIEW public.drivers_safe_view IS
  'Motoristas para as telas; telefone, observacoes e motivo de blacklist inteiros so para administrador e gerente. Manter security_invoker = false: a visao decide pelo papel, nao abre a tabela.';

-- ---------------------------------------------------------------------------
-- 2. orders_operator_view: observacao interna e metadata mascaradas abaixo de administrador/gerente
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.orders_operator_view WITH (security_invoker = false) AS
-- Produção: a coluna `id` vem na frente e precisa continuar (recado 10516); tirá-la reprova com
-- "cannot drop columns from view".
 SELECT o.id,
        o.lalamove_id,
        o.status,
        o.pickup_address,
        o.delivery_address,
        CASE
          WHEN o.customer_phone IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN o.customer_phone
          ELSE '***RESTRITO***'::text
        END AS customer_phone,
        o.customer_name,
        o.vehicle_type,
        o.total_cost,
        o.currency,
        o.scheduled_at,
        o.estimated_delivery,
        o.actual_delivery,
        o.driver_id,
        o.is_urgent,
        o.outcome,
        o.delay_minutes,
        o.duration_minutes,
        o.distance_meters,
        o.tags,
        o.department,
        o.cost_center,
        o.internal_status,
        o.internal_order_id,
        o.share_link,
        CASE
          WHEN o.internal_notes IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN o.internal_notes
          ELSE public.mascarar_telefones(o.internal_notes)
        END AS internal_notes,
        o.custom_rating,
        o.quotation_id,
        o.pickup_latitude,
        o.pickup_longitude,
        o.delivery_latitude,
        o.delivery_longitude,
        CASE
          WHEN o.metadata IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN o.metadata
          ELSE public.mascarar_telefones_json(o.metadata)
        END AS metadata,
        o.created_at,
        o.updated_at,
        -- Produção (recado 10516): estas duas colunas ficam no fim, na mesma ordem da producao.
        -- Tira-las reprova com "cannot drop columns from view".
        CASE
          WHEN o.driver_phone IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN o.driver_phone
          ELSE '***RESTRITO***'::text
        END AS driver_phone,
        CASE
          WHEN o.pickup_contact_phone IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN o.pickup_contact_phone
          ELSE '***RESTRITO***'::text
        END AS pickup_contact_phone
   FROM public.lalamove_orders o
  WHERE has_role(auth.uid(), 'admin'::app_role)
     OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role)
     OR has_role(auth.uid(), 'viewer'::app_role);

COMMENT ON VIEW public.orders_operator_view IS
  'Pedidos para as telas; telefone do cliente, observacao interna e metadata inteiros so para administrador e gerente. Manter security_invoker = false e sem SELECT na tabela.';

-- ---------------------------------------------------------------------------
-- 3. Conferencia: as quatro colunas nao saem cruas abaixo de administrador/gerente
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_def text;
BEGIN
  IF pg_get_viewdef('public.drivers_safe_view'::regclass, true) !~* 'mascarar_telefones' THEN
    RAISE EXCEPTION 'drivers_safe_view sem mascara nas observacoes';
  END IF;
  IF pg_get_viewdef('public.orders_operator_view'::regclass, true) !~* 'mascarar_telefones_json' THEN
    RAISE EXCEPTION 'orders_operator_view sem mascara no metadata';
  END IF;
  FOREACH v_def IN ARRAY ARRAY['drivers_safe_view', 'orders_operator_view'] LOOP
    IF EXISTS (
      SELECT 1 FROM pg_class
       WHERE oid = ('public.' || v_def)::regclass
         AND coalesce(array_to_string(reloptions, ','), '') NOT LIKE '%security_invoker=false%'
    ) THEN
      RAISE EXCEPTION '%: security_invoker = false se perdeu', v_def;
    END IF;
    IF pg_get_viewdef(('public.' || v_def)::regclass, true) !~* 'has_role' THEN
      RAISE EXCEPTION '%: WHERE por papel se perdeu', v_def;
    END IF;
  END LOOP;
  -- Recado 10516: a producao tem 37 colunas nesta visao; a recriacao trouxe 35.
  -- As duas que faltavam (driver_phone, pickup_contact_phone) voltam no fim, na
  -- mesma ordem da producao, mascaradas por papel. CREATE OR REPLACE VIEW nao
  -- aceita tirar coluna, entao aqui a conferencia tb compara nomes e ordem.
  IF (SELECT string_agg(attname, ',' ORDER BY attnum)
        FROM pg_attribute
       WHERE attrelid = 'public.orders_operator_view'::regclass AND attnum > 0 AND NOT attisdropped)
     IS DISTINCT FROM
     'id,lalamove_id,status,pickup_address,delivery_address,customer_phone,customer_name,vehicle_type,total_cost,currency,scheduled_at,estimated_delivery,actual_delivery,driver_id,is_urgent,outcome,delay_minutes,duration_minutes,distance_meters,tags,department,cost_center,internal_status,internal_order_id,share_link,internal_notes,custom_rating,quotation_id,pickup_latitude,pickup_longitude,delivery_latitude,delivery_longitude,metadata,created_at,updated_at,driver_phone,pickup_contact_phone' THEN
    RAISE EXCEPTION 'orders_operator_view: colunas fora da ordem da producao (37)';
  END IF;
  RAISE NOTICE 'OK: observacoes e metadata das visoes de motorista e pedido mascaradas abaixo de administrador/gerente';
END
$$;

COMMIT;
