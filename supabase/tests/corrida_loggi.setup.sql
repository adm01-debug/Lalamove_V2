-- Banco proprio do teste `corrida_loggi.test.sql` (migration 20270110026000 + 20270110026100).
-- O harness de 00_stubs.sql tem poucas colunas e nao tem o barramento de eventos (0230), o
-- pg_cron, o Vault nem o pg_net. Aqui entra o minimo com a mesma forma do Supabase para as
-- duas migrations rodarem e a conferencia delas poder medir. Nada toca producao.
\set ON_ERROR_STOP on
SET client_min_messages = warning;
DROP DATABASE IF EXISTS lalamove_corrida_loggi;
CREATE DATABASE lalamove_corrida_loggi;
\c lalamove_corrida_loggi
SET client_min_messages = warning;

-- Default privileges como no Supabase: funcao nova nasce executavel por anon/authenticated,
-- e o REVOKE de cada migration e que fecha (e o que este teste cobra).
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS vault;
CREATE SCHEMA IF NOT EXISTS net;
CREATE SCHEMA IF NOT EXISTS cron;
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA public, auth, extensions TO anon, authenticated, service_role;

DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN', r);
    END IF;
  END LOOP;
  IF NOT (SELECT rolbypassrls FROM pg_roles WHERE rolname = 'service_role') THEN
    ALTER ROLE service_role BYPASSRLS;
  END IF;
END $$;
GRANT anon, authenticated, service_role TO CURRENT_USER;

-- --- auth (como no Supabase) -------------------------------------------------
CREATE OR REPLACE FUNCTION auth.jwt()
RETURNS jsonb LANGUAGE sql STABLE AS $f$
  SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $f$;
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid LANGUAGE sql STABLE AS $f$
  SELECT nullif(coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), auth.jwt() ->> 'sub'), '')::uuid $f$;
GRANT EXECUTE ON FUNCTION auth.jwt(), auth.uid() TO anon, authenticated, service_role;

-- --- papel, has_role e current_aal2 (copias reais das migrations da main) -----
CREATE TYPE public.app_role AS ENUM ('user', 'operator', 'manager', 'admin', 'viewer');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  assigned_by uuid,
  assigned_at timestamptz,
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT EXISTS (SELECT 1 FROM public.user_roles
                  WHERE user_id = _user_id AND role = _role AND is_active = true
                    AND (expires_at IS NULL OR expires_at > now()) AND auth.uid() = _user_id) $f$;
CREATE OR REPLACE FUNCTION public.current_aal2() RETURNS boolean LANGUAGE sql STABLE AS $f$
  SELECT coalesce((auth.jwt() ->> 'aal') = 'aal2', false) $f$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role), public.current_aal2() TO anon, authenticated, service_role;

-- --- tabelas reais (colunas e enums como no catalogo da producao) ------------
CREATE TYPE public.order_status AS ENUM ('PENDING','MATCHED','ON_GOING','PICKED_UP','COMPLETED','CANCELLED','REJECTED','EXPIRED','QUOTED','ASSIGNING_DRIVER','DELIVERING');
CREATE TYPE public.vehicle_type AS ENUM ('MOTORCYCLE','CAR','VAN','TRUCK');
CREATE TYPE public.delivery_outcome AS ENUM ('SUCCESS','FAILED','DAMAGED','STOLEN','LATE','WRONG_ADDRESS','CUSTOMER_UNAVAILABLE');

CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY,
  lalamove_id text NOT NULL,
  internal_order_id text,
  status public.order_status NOT NULL,
  pickup_address text NOT NULL,
  pickup_latitude numeric(10,8),
  pickup_longitude numeric(11,8),
  delivery_address text NOT NULL,
  delivery_latitude numeric(10,8),
  delivery_longitude numeric(11,8),
  customer_name text NOT NULL,
  customer_phone text,
  scheduled_at timestamptz,
  estimated_delivery timestamptz,
  actual_delivery timestamptz,
  driver_id uuid,
  vehicle_type public.vehicle_type NOT NULL,
  total_cost numeric(10,2) NOT NULL,
  currency text NOT NULL,
  tags text[],
  quotation_id text,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  cost_center text,
  department text,
  is_urgent boolean,
  internal_status text,
  share_link text,
  distance_meters integer,
  custom_rating numeric(3,2),
  internal_notes text,
  outcome public.delivery_outcome,
  delay_minutes integer,
  duration_minutes integer,
  lalamove_status text,
  driver_phone text,
  pickup_contact_phone text,
  requires_address_review boolean NOT NULL DEFAULT false,
  geocode_match_confidence text,
  archived_at timestamptz,
  archived_by uuid,
  archive_reason text
);
CREATE TABLE public.drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lalamove_id text,
  name text,
  phone text,
  vehicle_plate text,
  vehicle_type public.vehicle_type,
  status text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  archived_at timestamptz,
  archived_by uuid,
  archive_reason text
);
CREATE TABLE public.lalamove_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.lalamove_orders(id) ON DELETE CASCADE,
  stop_index integer,
  address text,
  latitude numeric(10,8),
  longitude numeric(11,8),
  contact_name text,
  contact_phone text,
  arrived_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  pod_status text,
  pod_image_url text,
  pod_delivered_at timestamptz,
  remarks text,
  place_id text,
  stop_id text,
  address_components jsonb,
  geocode_precision text,
  geocode_match_confidence text
);

-- Visoes como estao na main antes das duas migrations: a lista de pedidos escondida atras de
-- security_invoker=true (o RLS vale) e a de paradas com o telefone cru.
CREATE VIEW public.orders_safe_view WITH (security_invoker = true) AS
 SELECT id, lalamove_id, status, vehicle_type, customer_name,
        CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)
             THEN customer_phone ELSE '***RESTRITO***'::text END AS customer_phone,
        pickup_address, delivery_address, total_cost, currency, scheduled_at, estimated_delivery,
        actual_delivery, driver_id, share_link, tags, metadata, internal_notes, internal_order_id,
        internal_status, department, cost_center, quotation_id, is_urgent, outcome, delay_minutes,
        custom_rating, distance_meters, duration_minutes, pickup_latitude, pickup_longitude,
        delivery_latitude, delivery_longitude, created_at, updated_at
   FROM public.lalamove_orders t
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role);
CREATE VIEW public.lalamove_stops_operator_view WITH (security_invoker = false) AS
 SELECT s.id, s.order_id, s.stop_index, s.address, s.latitude, s.longitude, s.contact_name,
        CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)
             THEN s.contact_phone ELSE CASE WHEN s.contact_phone IS NULL THEN NULL ELSE '***RESTRITO***'::text END END AS contact_phone,
        s.arrived_at, s.completed_at, s.created_at, s.pod_status, s.pod_image_url, s.pod_delivered_at,
        s.remarks, s.place_id, s.stop_id, s.address_components, s.geocode_precision, s.geocode_match_confidence
   FROM public.lalamove_stops s
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role) OR has_role(auth.uid(), 'viewer'::app_role);

-- RLS ligada e grants como na main: authenticated ainda tem SELECT de tabela nas tres.
ALTER TABLE public.lalamove_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lalamove_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lalamove_orders, public.lalamove_stops, public.drivers, public.user_roles TO authenticated, service_role;
GRANT SELECT ON public.user_roles TO anon;
GRANT SELECT ON public.orders_safe_view, public.lalamove_stops_operator_view TO authenticated, service_role;
CREATE POLICY "Admins managers can view all orders" ON public.lalamove_orders FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager'));
CREATE POLICY "Operators can view orders" ON public.lalamove_orders FOR SELECT TO authenticated USING (has_role(auth.uid(), 'operator'));
CREATE POLICY "Viewers can view orders" ON public.lalamove_orders FOR SELECT TO authenticated USING (has_role(auth.uid(), 'viewer'));
CREATE POLICY "Admins managers can view all stops" ON public.lalamove_stops FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager') OR has_role(auth.uid(), 'operator') OR has_role(auth.uid(), 'viewer'));
CREATE POLICY "Admins managers can view all drivers" ON public.drivers FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager') OR has_role(auth.uid(), 'operator') OR has_role(auth.uid(), 'viewer'));
CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
CREATE POLICY "Service role full access user_roles" ON public.user_roles FOR ALL TO service_role USING (true) WITH CHECK (true);

-- --- barramento de eventos (forma da 20261226203000) e grants de la -----------
CREATE TABLE public.evento_destinos (
  nome text PRIMARY KEY,
  url text NOT NULL CHECK (url ~ '^https?://'),
  tipos text[] NOT NULL DEFAULT '{}',
  segredo_env text NOT NULL CHECK (segredo_env ~ '^PROMO_EVENTOS_[A-Z0-9_]+$'),
  nome_chave text NOT NULL DEFAULT 'ativa',
  ativo boolean NOT NULL DEFAULT true,
  max_tentativas integer NOT NULL DEFAULT 7,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.outbox (
  evento_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL,
  versao integer NOT NULL DEFAULT 1,
  origem text NOT NULL,
  ocorrido_em timestamptz NOT NULL DEFAULT now(),
  ids jsonb NOT NULL DEFAULT '{}',
  dados jsonb NOT NULL DEFAULT '{}',
  chave_unica text NOT NULL
);
CREATE TABLE public.outbox_entregas (
  evento_id uuid NOT NULL REFERENCES public.outbox(evento_id) ON DELETE CASCADE,
  destino text NOT NULL REFERENCES public.evento_destinos(nome),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','enviando','erro','entregue','morto')),
  tentativas integer NOT NULL DEFAULT 0,
  proxima_tentativa_em timestamptz NOT NULL DEFAULT now(),
  reservado_em timestamptz,
  ultimo_erro text,
  entregue_em timestamptz,
  PRIMARY KEY (evento_id, destino)
);
CREATE TABLE public.evento_inbox (
  evento_id uuid PRIMARY KEY,
  tipo text NOT NULL,
  origem text,
  ocorrido_em timestamptz,
  ids jsonb NOT NULL DEFAULT '{}',
  dados jsonb NOT NULL DEFAULT '{}',
  recebido_em timestamptz NOT NULL DEFAULT now(),
  processado_em timestamptz,
  motivo text
);
CREATE TABLE public.evento_inbox_erros (
  evento_id uuid PRIMARY KEY REFERENCES public.evento_inbox(evento_id) ON DELETE CASCADE,
  tipo text NOT NULL,
  erro text NOT NULL,
  tentativas integer NOT NULL DEFAULT 1,
  primeiro_em timestamptz NOT NULL DEFAULT now(),
  ultimo_em timestamptz NOT NULL DEFAULT now(),
  resolvido_em timestamptz
);
CREATE TABLE public.evento_publicacao_falha (
  id bigserial PRIMARY KEY,
  evento_id uuid, tipo text, erro text, criado_em timestamptz DEFAULT now()
);
ALTER TABLE public.evento_destinos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbox_entregas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evento_inbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evento_publicacao_falha ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evento_inbox_erros ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evento_destinos, public.outbox, public.outbox_entregas, public.evento_inbox,
  public.evento_publicacao_falha, public.evento_inbox_erros FROM anon, authenticated;
GRANT ALL ON public.evento_destinos, public.outbox, public.outbox_entregas, public.evento_inbox,
  public.evento_publicacao_falha, public.evento_inbox_erros TO service_role;

-- Trigger e reprocessamento da 0230 (o processador real vem da migration 026000).
CREATE OR REPLACE FUNCTION public.evento_inbox_processar(p_evento_id uuid, p_processar text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
BEGIN
  RAISE NOTICE 'debug: processar chamado';
  RETURN NULL;
END;
$fn$;
CREATE OR REPLACE FUNCTION public.evento_inbox_ao_receber() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
begin
  begin
    perform public.evento_inbox_processar(new.evento_id, null);
  exception when others then
    null;
  end;
  return null;
end;
$function$;
CREATE TRIGGER trg_evento_inbox_processar AFTER INSERT ON public.evento_inbox
  FOR EACH ROW EXECUTE FUNCTION public.evento_inbox_ao_receber();
CREATE OR REPLACE FUNCTION public.eventos_reprocessar_entrada(p_evento_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
begin
  if not exists (select 1 from public.evento_inbox i where i.evento_id = p_evento_id) then
    return false;
  end if;
  update public.evento_inbox i set processado_em = null
   where i.evento_id = p_evento_id and i.processado_em is not null;
  perform public.evento_inbox_processar(p_evento_id, null);
  return true;
end;
$function$;

-- --- Vault, pg_net e pg_cron (forma do Supabase; o http_post anota a chamada) --
CREATE TABLE vault.secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text, description text, secret text,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE VIEW vault.decrypted_secrets AS
  SELECT id, name, description, secret, created_at, updated_at, secret AS decrypted_secret FROM vault.secrets;
GRANT USAGE ON SCHEMA vault TO anon, authenticated, service_role;
GRANT SELECT ON vault.decrypted_secrets TO service_role;

CREATE SEQUENCE net.request_id_seq;
CREATE TABLE net.http_chamadas (
  id bigint PRIMARY KEY, url text, headers jsonb, body jsonb, timeout_milliseconds integer, chamado_em timestamptz DEFAULT now()
);
CREATE FUNCTION net.http_post(url text, body jsonb DEFAULT '{}', params jsonb DEFAULT '{}',
  headers jsonb DEFAULT '{"Content-Type":"application/json"}', timeout_milliseconds integer DEFAULT 5000)
RETURNS bigint LANGUAGE plpgsql AS $f$
DECLARE v_id bigint := nextval('net.request_id_seq');
BEGIN
  INSERT INTO net.http_chamadas (id, url, headers, body, timeout_milliseconds)
  VALUES (v_id, http_post.url, headers, body, timeout_milliseconds);
  RETURN v_id;
END $f$;
CREATE TABLE cron.job (
  jobid bigserial PRIMARY KEY,
  schedule text NOT NULL,
  command text NOT NULL,
  nodename text DEFAULT 'localhost',
  nodeport integer DEFAULT 5432,
  database text DEFAULT current_database(),
  username text DEFAULT CURRENT_USER,
  active boolean DEFAULT true,
  jobname text,
  UNIQUE (jobname, username)
);
CREATE FUNCTION cron.schedule(job_name text, schedule text, command text) RETURNS bigint
LANGUAGE sql AS $f$
  INSERT INTO cron.job (jobname, schedule, command) VALUES ($1, $2, $3)
  ON CONFLICT (jobname, username) DO UPDATE SET schedule = excluded.schedule, command = excluded.command
  RETURNING jobid $f$;
CREATE FUNCTION cron.unschedule(job_name text) RETURNS boolean LANGUAGE plpgsql AS $f$
BEGIN
  DELETE FROM cron.job WHERE jobname = job_name;
  IF NOT FOUND THEN RAISE EXCEPTION 'could not find valid entry for job ''%''', job_name; END IF;
  RETURN true;
END $f$;
REVOKE ALL ON FUNCTION public.evento_inbox_ao_receber() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.evento_inbox_ao_receber() TO service_role;
REVOKE ALL ON FUNCTION public.eventos_reprocessar_entrada(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_reprocessar_entrada(uuid) TO service_role;
