-- Minimo que a 20270110007000 usa, em banco proprio (ver run.sh). Colunas e opcoes
-- das visoes como estao na main: invoker, mascara na expressao e sem guarda de papel.
\set ON_ERROR_STOP on
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO PUBLIC;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT NULLIF(current_setting('teste.uid', true), '')::uuid $$;
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- Aqui `authenticated` precisa ser papel de LOGIN: cada leitura do teste e uma
-- conexao propria (ver pii_telefone_796.test.sql), em banco descartavel.
ALTER ROLE authenticated LOGIN PASSWORD 'x';
ALTER ROLE service_role LOGIN PASSWORD 'x';
-- Banco proprio e novo: os papeis deixam de existir com o DROP DATABASE, mas o
-- service container do CI pode ja ter rodado o harness (papeis ficam orfaos) e
-- entao o dono deles, nao o postgres, e quem cria as tabelas abaixo.
ALTER ROLE authenticated NOSUPERUSER NOBYPASSRLS NOLOGIN;
ALTER ROLE service_role NOSUPERUSER BYPASSRLS NOLOGIN;
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'operator', 'viewer', 'user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL, role public.app_role NOT NULL,
  is_active boolean NOT NULL DEFAULT true, expires_at timestamptz
);
-- Sem RLS de proposito: no banco do service container ela pode estar ligada por
-- outro harness, e policy de papel fecharia a leitura que has_role() faz.
ALTER TABLE public.user_roles DISABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.has_role(p_user uuid, p_role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER AS
  $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user AND role = p_role AND is_active) $$;
GRANT SELECT ON public.user_roles TO authenticated;

CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lalamove_id text, status text, pickup_address text, delivery_address text,
  customer_phone text, driver_phone text, pickup_contact_phone text,
  customer_name text, vehicle_type text, total_cost numeric, currency text,
  scheduled_at timestamptz, estimated_delivery timestamptz, actual_delivery timestamptz,
  driver_id uuid, is_urgent boolean, outcome text, delay_minutes integer,
  duration_minutes integer, distance_meters numeric, tags text[], department text,
  cost_center text, internal_status text, internal_order_id text, share_link text,
  internal_notes text, custom_rating integer, quotation_id uuid,
  pickup_latitude numeric, pickup_longitude numeric, delivery_latitude numeric,
  delivery_longitude numeric, metadata jsonb, created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE TABLE public.drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text, phone text, vehicle_type text, status text, rating numeric,
  risk_score numeric, risk_level text, total_deliveries integer,
  completed_deliveries integer, failed_deliveries integer, cancelled_deliveries integer,
  success_rate numeric, failure_rate numeric, avg_delay_minutes numeric, lalamove_id text,
  vehicle_plate text, photo_url text, blacklisted boolean, blacklist_reason text,
  whitelisted boolean, notes text, last_active_at timestamptz, last_delivery_at timestamptz,
  last_evaluated_at timestamptz, first_seen_at timestamptz, external_rating numeric,
  external_success_rate numeric, external_total_deliveries integer, risk_reasons text[],
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);

-- Estado da main: as visoes nascem sem WHERE de papel e o grant e de tabela cheio.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lalamove_orders, public.drivers TO authenticated;
GRANT SELECT ON public.lalamove_orders, public.drivers TO service_role;
ALTER TABLE public.lalamove_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
CREATE POLICY pedidos_por_papel ON public.lalamove_orders FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
      OR has_role(auth.uid(),'operator') OR has_role(auth.uid(),'viewer'));
CREATE POLICY motoristas_por_papel ON public.drivers FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')
      OR has_role(auth.uid(),'operator') OR has_role(auth.uid(),'viewer'));

CREATE VIEW public.orders_safe_view WITH (security_invoker = true) AS
  SELECT id, lalamove_id, status, vehicle_type, customer_name,
         CASE WHEN has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager') THEN customer_phone
              ELSE '***RESTRITO***' END AS customer_phone,
         pickup_address, delivery_address, total_cost, currency, scheduled_at,
         estimated_delivery, actual_delivery, driver_id, share_link, tags, metadata,
         internal_notes, internal_order_id, internal_status, department, cost_center,
         quotation_id, is_urgent, outcome, delay_minutes, custom_rating, distance_meters,
         duration_minutes, pickup_latitude, pickup_longitude, delivery_latitude,
         delivery_longitude, created_at, updated_at
    FROM public.lalamove_orders;
CREATE VIEW public.orders_operator_view WITH (security_invoker = true) AS
  SELECT id, lalamove_id, status, pickup_address, delivery_address,
         CASE WHEN has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager') THEN customer_phone
              ELSE '***RESTRITO***' END AS customer_phone,
         customer_name, vehicle_type, total_cost, currency, scheduled_at, estimated_delivery,
         actual_delivery, driver_id, is_urgent, outcome, delay_minutes, duration_minutes,
         distance_meters, tags, department, cost_center, internal_status, internal_order_id,
         share_link, internal_notes, custom_rating, quotation_id, pickup_latitude,
         pickup_longitude, delivery_latitude, delivery_longitude, metadata, created_at,
         updated_at,
         CASE WHEN has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager') THEN driver_phone
              ELSE '***RESTRITO***' END AS driver_phone,
         CASE WHEN has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager') THEN pickup_contact_phone
              ELSE '***RESTRITO***' END AS pickup_contact_phone
    FROM public.lalamove_orders;
CREATE VIEW public.drivers_safe_view WITH (security_invoker = true) AS
  SELECT id, name, vehicle_type, status, rating, risk_score, risk_level,
         total_deliveries, completed_deliveries, failed_deliveries, cancelled_deliveries,
         success_rate, failure_rate, avg_delay_minutes, lalamove_id, vehicle_plate, photo_url,
         blacklisted, blacklist_reason, whitelisted, notes, last_active_at, last_delivery_at,
         last_evaluated_at, first_seen_at, external_rating, external_success_rate,
         external_total_deliveries, risk_reasons, created_at, updated_at,
         CASE WHEN has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager') THEN phone
              ELSE '***RESTRITO***' END AS phone
    FROM public.drivers;
GRANT SELECT ON public.orders_safe_view, public.orders_operator_view, public.drivers_safe_view TO authenticated;
