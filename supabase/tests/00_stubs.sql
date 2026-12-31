-- Stubs do schema de produção, apenas o necessário para exercitar o trigger
-- geo_evaluate_tracking() fora do Supabase. Os tipos seguem o DDL real:
--  - lalamove_orders/active_tracking: 20251224143803 (DECIMAL(10,8)/(11,8))
--  - order_geo_events: 20261122130100_geo_foundation.sql:248
--  - job_queue: 20261122120200_job_queue_system.sql:17
-- Este arquivo NÃO é migration: vive em supabase/tests e só é carregado por run.sh.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- auth.uid() existe no Supabase; aqui lê o JWT simulado e devolve NULL quando
-- ninguém está logado (comportamento dos cenários que não fazem SET ROLE).
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
-- auth.jwt(): so o claim `aal` importa aqui (current_aal2/is_aal2).
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;

-- Roles do Supabase, para o teste negativo de RLS (04_rls_negativa.sql) poder
-- dizer "sou anon" ou "sou o viewer X". Nada aqui existe em produção por este arquivo.
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated;

DO $$ BEGIN CREATE TYPE public.app_role AS ENUM ('admin','manager','operator','viewer','user'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Stub da tabela que has_role() consulta (20260712210653:8-16).
CREATE TABLE IF NOT EXISTS public.user_roles (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id  uuid NOT NULL,
  role     public.app_role NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz
);

-- permissions / role_permissions: DDL de 20251231115949, sem os timestamps.
CREATE TABLE IF NOT EXISTS public.permissions (
  id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name   text NOT NULL UNIQUE,
  module text NOT NULL,
  action text NOT NULL
);
CREATE TABLE IF NOT EXISTS public.role_permissions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role          public.app_role NOT NULL,
  permission_id uuid REFERENCES public.permissions(id) ON DELETE CASCADE,
  UNIQUE (role, permission_id)
);

DO $$ BEGIN
  CREATE TYPE public.alert_type AS ENUM (
    'DRIVER_APPROACHING_PICKUP','DRIVER_ARRIVED_PICKUP',
    'DRIVER_APPROACHING_DELIVERY','DRIVER_ARRIVED_DELIVERY',
    'LATE_DELIVERY','ETA_DELAY','OFF_ROUTE','ROUTE_REPLANNED',
    'INTEGRATION_FAILURE','NO_DRIVER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.geo_defaults (
  id                       boolean PRIMARY KEY DEFAULT true CHECK (id),
  approach_radius_m        integer NOT NULL DEFAULT 500,
  approach_eta_min         integer NOT NULL DEFAULT 10,
  arrived_radius_m         integer NOT NULL DEFAULT 100,
  off_route_threshold_m    integer NOT NULL DEFAULT 50,
  notify_delivery_contact  boolean NOT NULL DEFAULT true,
  late_tolerance_min       integer NOT NULL DEFAULT 15
);

CREATE TABLE IF NOT EXISTS public.lalamove_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lalamove_id text,
  lalamove_status text,
  status text,
  pickup_latitude  DECIMAL(10,8),
  pickup_longitude DECIMAL(11,8),
  delivery_latitude  DECIMAL(10,8),
  delivery_longitude DECIMAL(11,8),
  pickup_address text,
  delivery_address text,
  scheduled_at timestamptz,
  share_link text,
  driver_name text,
  driver_plate text,
  pickup_contact_name text,
  pickup_contact_phone text,
  supplier_contact text,
  auto_notify_supplier boolean DEFAULT false,
  approach_radius_m integer,
  approach_eta_min integer,
  notify_delivery_contact boolean
);

CREATE TABLE IF NOT EXISTS public.lalamove_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.lalamove_orders(id) ON DELETE CASCADE,
  stop_index integer NOT NULL DEFAULT 0,
  latitude  DECIMAL(10,8),
  longitude DECIMAL(11,8),
  contact_name text,
  contact_phone text,
  arrived_at timestamptz,
  UNIQUE (order_id, stop_index)
);

CREATE TABLE IF NOT EXISTS public.active_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.lalamove_orders(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL,
  current_latitude  DECIMAL(10,8) NOT NULL,
  current_longitude DECIMAL(11,8) NOT NULL,
  heading DECIMAL(5,2),
  speed   DECIMAL(6,2),
  eta_minutes integer,
  last_updated timestamptz NOT NULL DEFAULT now(),
  expected_route jsonb,
  tracking_status text DEFAULT 'ACTIVE',
  tracking_started_at timestamptz,
  tracking_ended_at timestamptz,
  distance_to_route_m   numeric(10,1),
  distance_to_next_stop_m numeric(10,1),
  next_stop_index integer NOT NULL DEFAULT 0,
  near_stop_cycles integer NOT NULL DEFAULT 0,
  off_route_cycles integer NOT NULL DEFAULT 0,
  is_on_route boolean,
  route_computed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.alert_type NOT NULL,
  severity text NOT NULL DEFAULT 'INFO',
  title text NOT NULL,
  message text NOT NULL,
  order_id uuid,
  driver_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_geo_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.lalamove_orders(id) ON DELETE CASCADE,
  event_type public.alert_type NOT NULL,
  stop_index integer NOT NULL DEFAULT 0,
  triggered_at timestamptz NOT NULL DEFAULT now(),
  driver_lat numeric(10,7),
  driver_lng numeric(10,7),
  distance_m numeric(10,1),
  eta_min integer,
  alert_id uuid REFERENCES public.alerts(id) ON DELETE SET NULL,
  job_id uuid,
  notified_at timestamptz,
  notification_status text NOT NULL DEFAULT 'queued'
    CHECK (notification_status IN ('queued','deferred','sent','failed','no_recipient','skipped','cancelled')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (order_id, event_type, stop_index)
);

CREATE TABLE IF NOT EXISTS public.job_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  priority integer NOT NULL DEFAULT 5,
  status text NOT NULL DEFAULT 'PENDING',
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  dedup_key text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  next_retry_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  last_error text
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_job_queue_dedup_open
  ON public.job_queue (dedup_key)
  WHERE dedup_key IS NOT NULL AND status IN ('PENDING','PROCESSING');

-- login_attempts / blocked_ips: DDL real de 20251231132341:2-11 e 20251231115949:58-70,
-- mais as colunas que 20260109204414:6-9 acrescenta. Lidas e escritas por
-- check_login_lockout_v2 / record_failed_login_v2 (etapa 184).
CREATE TABLE IF NOT EXISTS public.login_attempts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email text NOT NULL,
  ip_address inet,
  attempt_count integer NOT NULL DEFAULT 1,
  first_attempt_at timestamp with time zone NOT NULL DEFAULT now(),
  last_attempt_at timestamp with time zone NOT NULL DEFAULT now(),
  locked_until timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  user_agent text,
  is_suspicious boolean DEFAULT false,
  block_reason text
);

CREATE TABLE IF NOT EXISTS public.blocked_ips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address inet NOT NULL UNIQUE,
  reason text NOT NULL,
  blocked_by uuid,
  blocked_at timestamp with time zone DEFAULT now(),
  expires_at timestamp with time zone,
  is_permanent boolean DEFAULT false,
  attempts_count integer DEFAULT 0,
  last_attempt_at timestamp with time zone,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone DEFAULT now()
);

-- Stubs mínimos das tabelas que o teste negativo de RLS (04_rls_negativa.sql)
-- só precisa provar inacessíveis. As policies reais dessas tabelas filtram por
-- has_role(), então a coluna id basta: nenhuma expressão USING depende de outra.
DO $stub$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['drivers', 'tracking_events', 'lalamove_status_history', 'driver_incidents', 'alerts_sent'] LOOP
    EXECUTE format('CREATE TABLE IF NOT EXISTS public.%I (id uuid PRIMARY KEY DEFAULT gen_random_uuid())', t);
  END LOOP;
END $stub$;

-- Stub mínimo da fila de aprovação de motorista: o teste negativo de RLS só
-- precisa provar que anon não lê nada dela (colunas reais: 20260108144121).
CREATE TABLE IF NOT EXISTS public.driver_approval_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid,
  status text DEFAULT 'PENDING',
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.geo_defaults (id) VALUES (true) ON CONFLICT DO NOTHING;

-- O harness tem de ser repetivel no MESMO banco: no CI o Postgres e service
-- container e o banco persiste entre execucoes (rodar de novo depois de um vermelho);
-- fora do CI tudo nasce num container novo. 00_stubs nao cria as policies dessas
-- tabelas (vivem no 05 gerado) e varias migrations nao as derrubam antes do
-- CREATE, entao sobrava policy da rodada anterior e o CREATE colidia.
DROP POLICY IF EXISTS "Admins can delete tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Authenticated users can manage tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Authenticated users can view tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Authorized roles can view tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Managers can insert tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Managers can update tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Public can delete tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Public can insert tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Public can update tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Public can view tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Service role full access tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Service role has full access to tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Viewers can view tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Authenticated users can manage alerts" ON public.alerts;
DROP POLICY IF EXISTS "Authenticated users can view alerts" ON public.alerts;
DROP POLICY IF EXISTS "Authorized roles can view alerts" ON public.alerts;
DROP POLICY IF EXISTS "Managers can delete alerts" ON public.alerts;
DROP POLICY IF EXISTS "Operators can insert alerts" ON public.alerts;
DROP POLICY IF EXISTS "Operators can update alerts" ON public.alerts;
DROP POLICY IF EXISTS "Public can delete alerts" ON public.alerts;
DROP POLICY IF EXISTS "Public can insert alerts" ON public.alerts;
DROP POLICY IF EXISTS "Public can update alerts" ON public.alerts;
DROP POLICY IF EXISTS "Public can view alerts" ON public.alerts;
DROP POLICY IF EXISTS "Service role full access alerts" ON public.alerts;
DROP POLICY IF EXISTS "Service role has full access to alerts" ON public.alerts;
DROP POLICY IF EXISTS "Viewers can view alerts" ON public.alerts;
DROP POLICY IF EXISTS "Admins can delete alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Authenticated users can manage alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Authenticated users can view alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Authorized roles can view alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Managers can update alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Public can insert alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Public can view alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Service role full access alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Service role has full access to alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "System can insert alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Admins can delete approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Authenticated users can manage approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Authenticated users can view approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Authorized roles can view approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Managers can insert approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Managers can update approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Public can insert approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Public can update approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Public can view approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Service role full access approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Service role has full access to approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Viewers can view approval queue" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Admins can delete incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Authenticated users can insert incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Authenticated users can view incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Authorized roles can view incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Managers can update incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Operators can insert incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Public can insert incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Public can view incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Service role full access incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Service role has full access to incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Viewers can view incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Admins can delete drivers" ON public.drivers;
DROP POLICY IF EXISTS "Admins managers can view all drivers" ON public.drivers;
DROP POLICY IF EXISTS "Authenticated users can insert drivers" ON public.drivers;
DROP POLICY IF EXISTS "Authenticated users can update drivers" ON public.drivers;
DROP POLICY IF EXISTS "Authenticated users can view drivers" ON public.drivers;
DROP POLICY IF EXISTS "Authorized roles can view drivers" ON public.drivers;
DROP POLICY IF EXISTS "Managers can insert drivers" ON public.drivers;
DROP POLICY IF EXISTS "Managers can update drivers" ON public.drivers;
DROP POLICY IF EXISTS "Operators can view drivers limited" ON public.drivers;
DROP POLICY IF EXISTS "Public can insert drivers" ON public.drivers;
DROP POLICY IF EXISTS "Public can update drivers" ON public.drivers;
DROP POLICY IF EXISTS "Public can view drivers" ON public.drivers;
DROP POLICY IF EXISTS "Service role full access drivers" ON public.drivers;
DROP POLICY IF EXISTS "Service role has full access to drivers" ON public.drivers;
DROP POLICY IF EXISTS "Viewers can view drivers" ON public.drivers;
DROP POLICY IF EXISTS "Admins managers can view all orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Authenticated users can insert orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Authenticated users can update orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Authenticated users can view orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Authorized roles can view orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Managers can delete orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Operators can insert orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Operators can update orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Operators can view orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Public can insert orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Public can update orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Public can view orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Service role full access orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Service role has full access to orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Viewers can view orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Admins can delete status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Authenticated users can insert status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Authenticated users can view status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Authorized roles can view status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Managers can update status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Operators can insert status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Public can insert status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Public can view status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Service role full access status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Service role has full access to status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Viewers can view status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Admins can delete stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Admins managers can view all stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Authenticated users can insert stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Authenticated users can view stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Authorized roles can view stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Managers can update stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Operators can insert stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Operators can view stops limited" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Public can insert stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Public can view stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Service role full access stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Service role has full access to stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Admins can delete permissions" ON public.permissions;
DROP POLICY IF EXISTS "Admins can insert permissions" ON public.permissions;
DROP POLICY IF EXISTS "Admins can manage permissions" ON public.permissions;
DROP POLICY IF EXISTS "Admins can update permissions" ON public.permissions;
DROP POLICY IF EXISTS "Anyone authenticated can view permissions" ON public.permissions;
DROP POLICY IF EXISTS "Authorized roles can view permissions" ON public.permissions;
DROP POLICY IF EXISTS "Admins can delete role permissions" ON public.role_permissions;
DROP POLICY IF EXISTS "Admins can insert role permissions" ON public.role_permissions;
DROP POLICY IF EXISTS "Admins can manage role_permissions" ON public.role_permissions;
DROP POLICY IF EXISTS "Admins can update role permissions" ON public.role_permissions;
DROP POLICY IF EXISTS "Anyone authenticated can view role_permissions" ON public.role_permissions;
DROP POLICY IF EXISTS "Authorized roles can view role_permissions" ON public.role_permissions;
DROP POLICY IF EXISTS "Admins can delete tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Allow authenticated users to view tracking" ON public.tracking_events;
DROP POLICY IF EXISTS "Authenticated users can insert tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Authenticated users can view tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Authorized roles can view tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Managers can update tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Operators can insert tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Public can insert tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Public can view tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Service role full access tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Service role has full access to tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "System can insert tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Users can view tracking for their orders" ON public.tracking_events;
DROP POLICY IF EXISTS "Admins can delete user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can insert user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can update user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins require MFA to manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Authenticated users can insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "Authenticated users can update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Authenticated users can view roles" ON public.user_roles;
DROP POLICY IF EXISTS "MFA admins can delete roles" ON public.user_roles;
DROP POLICY IF EXISTS "MFA admins can insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "MFA admins can update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Service role full access user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
