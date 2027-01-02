-- Minimo que a 20270110170000 e o teste dela usam, em banco proprio (ver run.sh). As regras sao as
-- que estao no ar para estas tabelas.
\set ON_ERROR_STOP on
DROP DATABASE IF EXISTS lalamove_nada_se_apaga;
CREATE DATABASE lalamove_nada_se_apaga;
\c lalamove_nada_se_apaga
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO PUBLIC;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'operator', 'viewer');
CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
CREATE FUNCTION public.has_role(p_user uuid, p_role public.app_role) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS
  $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user AND role = p_role) $$;
CREATE FUNCTION public.current_aal2() RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal' = 'aal2', false) $$;

CREATE TABLE public.drivers (id uuid PRIMARY KEY, name text NOT NULL);
CREATE TABLE public.lalamove_orders (id uuid PRIMARY KEY);
CREATE TABLE public.lalamove_stops (id uuid PRIMARY KEY);
CREATE TABLE public.driver_approval_queue (id uuid PRIMARY KEY);
CREATE TABLE public.alerts_sent (id uuid PRIMARY KEY);
CREATE TABLE public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL CONSTRAINT contacts_owner_id_fkey REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL, phone_e164 text NOT NULL, kind text NOT NULL,
  UNIQUE (owner_id, phone_e164));
CREATE TABLE public.driver_incidents (id uuid PRIMARY KEY, driver_id uuid NOT NULL, type text, severity text, description text);
CREATE TABLE public.webhook_events (id uuid PRIMARY KEY, event_type text, raw_payload jsonb);
CREATE TABLE public.alert_configurations (id uuid PRIMARY KEY, alert_type text, channel text);
CREATE TABLE public.notification_optouts (phone text PRIMARY KEY, reason text);

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'user_roles' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['driver_approval_queue','alerts_sent','driver_incidents','webhook_events','alert_configurations'] LOOP
    EXECUTE format($q$CREATE POLICY "apaga admin" ON public.%I FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'))$q$, t);
  END LOOP;
END $$;
CREATE POLICY "Users manage their own contacts" ON public.contacts
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "admin gerencia opt-outs" ON public.notification_optouts
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
