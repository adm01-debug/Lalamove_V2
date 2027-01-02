-- Reversao de 20270110025000_observacoes_das_visoes_mascaradas.sql
-- Volta as duas visoes ao texto anterior (observacoes e metadata sem a mascara), com security_invoker = false
-- e o WHERE por papel como estavam antes desta migration.
--
-- DROP VIEW + CREATE VIEW, e nao CREATE OR REPLACE: esta migration muda o TIPO da coluna
-- (`metadata` vira json mascarado e as observacoes viram o CASE), e CREATE OR REPLACE nao
-- troca tipo nem nome de coluna existente — devolve "cannot drop columns from view". O DROP
-- leva os acessos junto, entao os privilegios sao devolvidos logo depois do CREATE, com a
-- leitura so para authenticated (o estado que a 20270110008000 e a 20270110017000 deixam).
--
-- Aplicar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>

BEGIN;

-- A recriacao so pode perder o que esta sendo trocado: se alguem tiver criado dependente
-- destas visoes depois da aplicacao, o DROP falha em vez de derrubar o dependente junto.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid
      JOIN pg_class v ON v.oid = r.ev_class
     WHERE v.relname IN ('drivers_safe_view', 'orders_operator_view')
       AND d.refobjid IN ('public.drivers_safe_view'::regclass, 'public.orders_operator_view'::regclass)
       AND v.relkind = 'v'
       AND v.relname NOT IN ('drivers_safe_view', 'orders_operator_view')
  ) THEN
    RAISE EXCEPTION 'outra visao depende das duas: desfaca essa antes';
  END IF;
END
$$;

DROP VIEW IF EXISTS public.drivers_safe_view;
DROP VIEW IF EXISTS public.orders_operator_view;

CREATE VIEW public.drivers_safe_view WITH (security_invoker = false) AS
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
        d.blacklist_reason,
        d.whitelisted,
        d.notes,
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
  'Motoristas para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = false: a visao decide pelo papel, nao abre a tabela.';

CREATE VIEW public.orders_operator_view WITH (security_invoker = false) AS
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
        o.internal_notes,
        o.custom_rating,
        o.quotation_id,
        o.pickup_latitude,
        o.pickup_longitude,
        o.delivery_latitude,
        o.delivery_longitude,
        o.metadata,
        o.created_at,
        o.updated_at,
        o.driver_phone,
        o.pickup_contact_phone
   FROM public.lalamove_orders o
  WHERE has_role(auth.uid(), 'admin'::app_role)
     OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role)
     OR has_role(auth.uid(), 'viewer'::app_role);

COMMENT ON VIEW public.orders_operator_view IS
  'Pedidos para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = false.';

-- Acessos iguais aos de antes do DROP (estado da 20270110008000 e da 20270110017000):
-- authenticated le, anon nao, e ninguem escreve pela visao.
REVOKE ALL ON public.drivers_safe_view FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.orders_operator_view FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.drivers_safe_view TO authenticated;
GRANT SELECT ON public.orders_operator_view TO authenticated;

DO $$
DECLARE
  visao text;
BEGIN
  FOREACH visao IN ARRAY ARRAY['public.drivers_safe_view', 'public.orders_operator_view'] LOOP
    IF NOT has_table_privilege('authenticated', visao, 'SELECT') THEN
      RAISE EXCEPTION '%: authenticated perdeu a leitura', visao;
    END IF;
    IF has_table_privilege('anon', visao, 'SELECT') THEN
      RAISE EXCEPTION '%: anon ficou com leitura', visao;
    END IF;
    IF has_table_privilege('authenticated', visao, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') THEN
      RAISE EXCEPTION '%: authenticated ficou com escrita', visao;
    END IF;
  END LOOP;
END
$$;

COMMIT;
