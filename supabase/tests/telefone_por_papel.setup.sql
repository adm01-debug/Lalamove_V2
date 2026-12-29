-- Minimo que as visoes e as regras de telefone usam, em banco proprio (ver run.sh). Colunas como em producao; dado ficticio.
\set ON_ERROR_STOP on
DROP DATABASE IF EXISTS lalamove_papel;
CREATE DATABASE lalamove_papel;
\c lalamove_papel
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO PUBLIC;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT '00000000-0000-0000-0000-000000000001'::uuid $$;
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'operator', 'viewer');
CREATE FUNCTION public.current_aal2() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
CREATE FUNCTION public.has_role(p_user uuid, p_role public.app_role) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT coalesce(current_setting('teste.papel', true), '') = p_role::text $$;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;

CREATE TABLE public.drivers (
  id uuid PRIMARY KEY, lalamove_id text, name text, phone text, photo_url text, vehicle_type text, vehicle_plate text, risk_score numeric,
  status text, total_deliveries int, completed_deliveries int, rating numeric, last_active_at timestamptz, created_at timestamptz, updated_at timestamptz,
  external_rating numeric, external_total_deliveries int, external_success_rate numeric, risk_reasons jsonb, risk_level text, whitelisted boolean,
  blacklisted boolean, blacklist_reason text, notes text, last_evaluated_at timestamptz, failed_deliveries int, cancelled_deliveries int,
  success_rate numeric, failure_rate numeric, avg_delay_minutes numeric, last_delivery_at timestamptz, first_seen_at timestamptz);
CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY, lalamove_id text, internal_order_id text, status text, pickup_address text, pickup_latitude numeric, pickup_longitude numeric,
  delivery_address text, delivery_latitude numeric, delivery_longitude numeric, customer_name text, customer_phone text, scheduled_at timestamptz,
  estimated_delivery timestamptz, actual_delivery timestamptz, driver_id uuid, vehicle_type text, total_cost numeric, currency text, tags text[],
  quotation_id text, metadata jsonb, created_at timestamptz, updated_at timestamptz, cost_center text, department text, is_urgent boolean,
  internal_status text, share_link text, distance_meters int, custom_rating numeric, internal_notes text, outcome text, delay_minutes int,
  duration_minutes int, cancellation_notes text, driver_phone text, pickup_contact_phone text);
CREATE TABLE public.lalamove_stops (
  id uuid PRIMARY KEY, order_id uuid, stop_index int, address text, latitude numeric, longitude numeric, contact_name text, contact_phone text,
  arrived_at timestamptz, completed_at timestamptz, created_at timestamptz, pod_status text, pod_image_url text, pod_delivered_at timestamptz,
  remarks text, stop_id text, place_id text, address_components jsonb, geocode_precision text, geocode_match_confidence text);
CREATE TABLE public.notification_messages (
  id uuid PRIMARY KEY, alert_id uuid, order_id uuid, driver_id uuid, stop_id uuid, event text, role text, direction text, channel text, provider text,
  recipient_phone text, client_message_id text, provider_message_id text, template_key text, template_version int, body_preview text, status text,
  error_code text, attempt int, fallback_of uuid, cost_cents int, segments int, provider_sequence bigint, occurred_at timestamptz, sent_at timestamptz,
  delivered_at timestamptz, read_at timestamptz, failed_at timestamptz, expires_at timestamptz, metadata jsonb, created_at timestamptz, updated_at timestamptz);
CREATE TABLE public.ext_empresas (id uuid PRIMARY KEY, nome text);
CREATE TABLE public.ext_contatos (id uuid PRIMARY KEY, empresa_id uuid, nome text, telefone text, whatsapp text);
CREATE TABLE public.ext_fornecedores (empresa_id uuid PRIMARY KEY, categoria text);
CREATE TABLE public.ext_transportadoras (empresa_id uuid PRIMARY KEY, tipo_frete text);
CREATE TABLE public.ext_colaboradores (id uuid PRIMARY KEY, nome text, telefone text, celular text);
CREATE TABLE public.ext_cargos (id uuid PRIMARY KEY, nome text);
CREATE TABLE public.ext_departamentos (id uuid PRIMARY KEY, nome text);
CREATE VIEW public.vw_colaboradores WITH (security_invoker = true) AS SELECT * FROM public.ext_colaboradores;
CREATE VIEW public.vw_cadastros_externos WITH (security_invoker = true) AS
  SELECT e.id, e.nome, c.telefone AS phone, c.whatsapp FROM public.ext_empresas e LEFT JOIN public.ext_contatos c ON c.empresa_id = e.id;

-- Regras de linha: quem le pedido, parada, mensagem e motorista em producao, por papel.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES ('drivers', '{admin,manager,operator,viewer}'::text[]), ('lalamove_orders', '{admin,manager,operator,viewer}'),
                                 ('lalamove_stops', '{admin,manager,operator}'), ('notification_messages', '{admin,manager,operator}')) t(tabela, papeis) LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tabela);
    EXECUTE format('CREATE POLICY le ON public.%I FOR SELECT TO authenticated USING (current_setting(''teste.papel'', true) = ANY (%L::text[]))', r.tabela, r.papeis);
  END LOOP;
END $$;

INSERT INTO public.drivers (id, name, phone, notes, blacklist_reason) VALUES
  ('00000000-0000-0000-0000-0000000000d1', 'Motorista', '+5541987650001', 'Ligar (41) 98765-0002', 'Reclamou pelo 98765-0003');
INSERT INTO public.lalamove_orders (id, customer_name, customer_phone, driver_phone, pickup_contact_phone, internal_notes, cancellation_notes, metadata) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'Cliente', '+5541987650004', '41987650005', '41 98765 0006', 'Zap 41.98765.0007', 'Avisado no 987650008',
   '{"phone": 41987650009, "origem": {"obs": ["ligar 41987650010", 3]}, "ok": true}');
INSERT INTO public.lalamove_stops (id, order_id, stop_index, contact_name, contact_phone, remarks) VALUES
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 0, 'Portaria', '+5541987650011', 'Bloco B, 41 98765-0012');
INSERT INTO public.notification_messages (id, event, recipient_phone, body_preview, client_message_id, provider_message_id, error_code, metadata) VALUES
  ('00000000-0000-0000-0000-0000000000c1', 'ETA_DELAY', '+5541987650013', 'Fale com Ana - 41987650014', 'p|41987650015|0', '41987650016@c', 'numero 41987650017 invalido',
   '{"reason": "texto 41987650018", "retorno": {"to": "41987650019"}}');
INSERT INTO public.ext_empresas VALUES ('00000000-0000-0000-0000-0000000000e1', 'Empresa');
INSERT INTO public.ext_contatos VALUES ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e1', 'Contato', '41987650020', '41987650021');
INSERT INTO public.ext_colaboradores VALUES ('00000000-0000-0000-0000-0000000000e3', 'Pessoa', '41987650022', '41987650023');
