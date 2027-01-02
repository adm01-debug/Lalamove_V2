-- Setup do teste telefone_por_papel_visoes.test.sql.
-- Banco proprio (lalamove_telefone_por_papel), no molde de papel_e_segundo_fator.setup.sql.
-- Cria as pecas que as migrations do pacote (009000, 021000, 023000, 024000, 025000, 026100,
-- 017000) exigem e que o banco de replay/teste base ainda nao tem: visoes provisorias de
-- drivers/orders, notification_messages, alerts_sent/alert_configurations e os auxiliares
-- auth.* usados pelas visoes. Os dados de telefone sao ficticios (00000000xx).
\set ON_ERROR_STOP on
-- Em execucoes repetidas o banco proprio pode ja existir: recria do zero.
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'lalamove_telefone_por_papel' AND pid <> pg_backend_pid();
DROP DATABASE IF EXISTS lalamove_telefone_por_papel;
CREATE DATABASE lalamove_telefone_por_papel;
\connect lalamove_telefone_por_papel

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE ROLE anon NOLOGIN NOINHERIT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE ROLE authenticated NOLOGIN NOINHERIT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE SCHEMA IF NOT EXISTS auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT coalesce(NULLIF(current_setting('request.jwt.claim.role', true), ''), current_user)
$$;
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT coalesce(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;
CREATE OR REPLACE FUNCTION public.current_aal2() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;
GRANT EXECUTE ON FUNCTION auth.uid(), auth.role(), auth.jwt() TO anon, authenticated, service_role;

CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'operator', 'viewer');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz
);
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
     WHERE user_id = _user_id AND role = _role AND is_active
       AND (expires_at IS NULL OR expires_at > now())
  )
$$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Tabelas base (mesmas colunas que as visoes leem; telefones ficticios no teste)
-- ---------------------------------------------------------------------------
CREATE TABLE public.drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lalamove_id text, name text, phone text, photo_url text, vehicle_type text, vehicle_plate text,
  risk_score numeric, status text, total_deliveries integer, completed_deliveries integer,
  failed_deliveries integer, cancelled_deliveries integer, success_rate numeric, failure_rate numeric,
  avg_delay_minutes numeric, rating numeric, last_active_at timestamptz, last_delivery_at timestamptz,
  last_evaluated_at timestamptz, first_seen_at timestamptz, external_rating numeric,
  external_success_rate numeric, external_total_deliveries integer, risk_reasons jsonb, risk_level text,
  whitelisted boolean, blacklisted boolean, blacklist_reason text, notes text,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lalamove_id text, lalamove_status text, status text, pickup_address text, delivery_address text,
  scheduled_at timestamptz, share_link text, driver_name text, driver_plate text,
  pickup_contact_name text, pickup_contact_phone text,
  is_urgent boolean, outcome text, delay_minutes integer, duration_minutes integer, distance_meters integer,
  tags text[], department text, cost_center text, internal_status text, internal_order_id text,
  internal_notes text, custom_rating integer, quotation_id text, currency text, vehicle_type text,
  customer_name text, customer_phone text, total_cost numeric, estimated_delivery timestamptz,
  actual_delivery timestamptz, driver_id uuid, metadata jsonb,
  pickup_latitude numeric, pickup_longitude numeric, delivery_latitude numeric, delivery_longitude numeric,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), driver_phone text
);

CREATE TABLE public.lalamove_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  stop_index integer NOT NULL DEFAULT 0,
  stop_id text, address text, latitude numeric, longitude numeric, contact_name text, contact_phone text,
  remarks text, arrived_at timestamptz, completed_at timestamptz, created_at timestamptz DEFAULT now(),
  pod_status text, pod_image_url text, pod_delivered_at timestamptz, place_id text,
  address_components jsonb, geocode_precision text, geocode_match_confidence numeric
);

CREATE TABLE public.notification_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_id uuid, order_id uuid, driver_id uuid, stop_id uuid, event text, role text, direction text,
  channel text, provider text, recipient_phone text, client_message_id text, provider_message_id text,
  template_key text, template_version integer, body_preview text, status text, error_code text,
  attempt integer, fallback_of uuid, cost_cents integer, segments integer, provider_sequence integer,
  occurred_at timestamptz, sent_at timestamptz, delivered_at timestamptz, read_at timestamptz,
  failed_at timestamptz, expires_at timestamptz, metadata jsonb,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.alert_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text, config jsonb, enabled boolean DEFAULT true,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.alerts_sent (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_id uuid, channel text, recipient text, status text, sent_at timestamptz, error_message text,
  metadata jsonb, created_at timestamptz DEFAULT now(), delivered_at timestamptz,
  retry_count integer DEFAULT 0
);

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE ON SCHEMA public TO service_role;

-- ---------------------------------------------------------------------------
-- Mascara provisoria (a 024000 substitui pela definitiva depois)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mascarar_telefones(text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT regexp_replace($1, '[0-9]{4,}', '***RESTRITO***', 'g')
$$;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Visoes provisorias (mesmas colunas que a producao entrega; a 17000/25000
-- reescreve a regra por papel em cima delas)
-- ---------------------------------------------------------------------------
CREATE VIEW public.drivers_safe_view WITH (security_invoker = false) AS
 SELECT d.id, d.name, d.vehicle_type, d.status, d.rating, d.risk_score, d.risk_level,
        d.total_deliveries, d.completed_deliveries, d.failed_deliveries, d.cancelled_deliveries,
        d.success_rate, d.failure_rate, d.avg_delay_minutes, d.lalamove_id, d.vehicle_plate,
        d.photo_url, d.blacklisted, d.blacklist_reason, d.whitelisted, d.notes,
        d.last_active_at, d.last_delivery_at, d.last_evaluated_at, d.first_seen_at,
        d.external_rating, d.external_success_rate, d.external_total_deliveries,
        d.risk_reasons, d.created_at, d.updated_at, d.phone
   FROM public.drivers d
  WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role)
     OR public.has_role(auth.uid(), 'viewer'::public.app_role);

CREATE VIEW public.orders_operator_view WITH (security_invoker = false) AS
 SELECT o.id, o.lalamove_id, o.status, o.pickup_address, o.delivery_address,
        o.customer_phone, o.customer_name, o.vehicle_type, o.total_cost, o.currency,
        o.scheduled_at, o.estimated_delivery, o.actual_delivery, o.driver_id, o.is_urgent,
        o.outcome, o.delay_minutes, o.duration_minutes, o.distance_meters, o.tags,
        o.department, o.cost_center, o.internal_status, o.internal_order_id, o.share_link,
        o.internal_notes, o.custom_rating, o.quotation_id, o.pickup_latitude, o.pickup_longitude,
        o.delivery_latitude, o.delivery_longitude, o.metadata, o.created_at, o.updated_at,
        o.driver_phone, o.pickup_contact_phone
   FROM public.lalamove_orders o
  WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role)
     OR public.has_role(auth.uid(), 'viewer'::public.app_role);

CREATE VIEW public.lalamove_stops_operator_view WITH (security_invoker = false) AS
 SELECT s.id, s.order_id, s.stop_index, s.stop_id, s.address, s.latitude, s.longitude,
        s.contact_name, s.contact_phone, s.remarks, s.arrived_at, s.completed_at, s.created_at,
        s.pod_status, s.pod_image_url, s.pod_delivered_at, s.place_id, s.address_components,
        s.geocode_precision, s.geocode_match_confidence
   FROM public.lalamove_stops s
  WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role);

CREATE VIEW public.notification_messages_operator_view WITH (security_invoker = false) AS
 SELECT m.id, m.alert_id, m.order_id, m.driver_id, m.stop_id, m.event, m.role, m.direction,
        m.channel, m.provider, m.recipient_phone, m.client_message_id, m.provider_message_id,
        m.template_key, m.template_version, m.body_preview, m.status, m.error_code, m.attempt,
        m.fallback_of, m.cost_cents, m.segments, m.provider_sequence, m.occurred_at, m.sent_at,
        m.delivered_at, m.read_at, m.failed_at, m.expires_at, m.metadata, m.created_at, m.updated_at
   FROM public.notification_messages m
  WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role);

CREATE VIEW public.orders_safe_view WITH (security_invoker = false) AS
 SELECT o.id, o.lalamove_id, o.status, o.vehicle_type, o.customer_name, o.customer_phone,
        o.pickup_address, o.delivery_address, o.total_cost, o.currency, o.scheduled_at,
        o.estimated_delivery, o.actual_delivery, o.driver_id, o.share_link, o.tags, o.metadata,
        o.internal_notes, o.internal_order_id, o.internal_status, o.department, o.cost_center,
        o.quotation_id, o.is_urgent, o.outcome, o.delay_minutes, o.custom_rating,
        o.distance_meters, o.duration_minutes, o.pickup_latitude, o.pickup_longitude,
        o.delivery_latitude, o.delivery_longitude, o.created_at, o.updated_at
   FROM public.lalamove_orders o
  WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role);

CREATE VIEW public.alert_configurations_operator_view WITH (security_invoker = false) AS
 SELECT c.* FROM public.alert_configurations c
  WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role)
     OR public.has_role(auth.uid(), 'viewer'::public.app_role);

GRANT SELECT ON public.drivers_safe_view, public.orders_operator_view,
  public.lalamove_stops_operator_view, public.notification_messages_operator_view,
  public.orders_safe_view, public.alert_configurations_operator_view TO authenticated;
REVOKE ALL ON public.drivers_safe_view, public.orders_operator_view,
  public.lalamove_stops_operator_view, public.notification_messages_operator_view,
  public.orders_safe_view, public.alert_configurations_operator_view FROM anon, authenticated;
GRANT SELECT ON public.drivers_safe_view, public.orders_operator_view,
  public.lalamove_stops_operator_view, public.notification_messages_operator_view,
  public.orders_safe_view, public.alert_configurations_operator_view TO authenticated;

GRANT SELECT ON public.user_roles TO service_role;

-- Tabelas de apoio exigidas pela 021000 (colonias minimas que as policies/grants tocam).
CREATE TABLE IF NOT EXISTS public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
CREATE TABLE IF NOT EXISTS public.order_geo_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid,
  event_type text,
  payload jsonb,
  created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.lalamove_order_replacements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  raw_payload text
);
CREATE TABLE IF NOT EXISTS public.lalamove_uapi_snapshot (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payload jsonb,
  expires_at timestamptz
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.webhook_events, public.order_geo_events,
  public.lalamove_order_replacements, public.lalamove_uapi_snapshot TO service_role;
-- O erro esperado: authenticated nao tem SELECT no contact_phone nem em recipient_phone nas tabelas.
-- A 017000 confere has_column_privilege(authenticated, telefone, 'SELECT') = false. Mas o REVOKE de
-- tabela deixa tudo em false; o INSERT/UPDATE antes eram concedidos por GRANT ALL em producao. Aqui
-- replicamos o padrao de producao: escrita liberada a authenticated nas colunas nao telefone e no
-- telefone (a 017000 preserva o que existia).
DO $$
DECLARE
  v_col text;
  v_tabela text;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY['lalamove_stops', 'notification_messages'] LOOP
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO v_col
      FROM pg_attribute
     WHERE attrelid = ('public.' || v_tabela)::regclass AND attnum > 0 AND NOT attisdropped;
    EXECUTE format('GRANT INSERT (%s), UPDATE (%s) ON public.%I TO authenticated', v_col, v_col, v_tabela);
  END LOOP;
END $$;
