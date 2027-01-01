-- Minimo que a 20270101120000 usa, em banco proprio (ver run.sh). Colunas e tipos como em producao.
-- As policies sao as que estao no ar: as de escrita das tres tabelas sao as recriadas pela
-- 20261231123000_escrita_sensivel_exige_mfa (unica que as substitui depois de 20260108144121/
-- 20260108144200), e a de DELETE de parada entra aqui exatamente como esta em producao hoje,
-- para a migration ter o que retirar.
\set ON_ERROR_STOP on
DROP DATABASE IF EXISTS lalamove_stops_sem_delete;
CREATE DATABASE lalamove_stops_sem_delete;
\c lalamove_stops_sem_delete
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
CREATE SCHEMA auth;GRANT USAGE ON SCHEMA auth TO PUBLIC;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('teste.uid', true), '')::uuid $$;
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'operator', 'viewer');
CREATE FUNCTION public.current_aal2() RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT current_setting('teste.aal', true) = 'aal2' $$;
-- Como em producao, o papel vem do cadastro do usuario (aqui, o papel da sessao de teste).
CREATE FUNCTION public.has_role(p_user uuid, p_role public.app_role) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT current_setting('teste.papel', true) = p_role::text AND p_user IS NOT NULL $$;

CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY,
  lalamove_status text NOT NULL DEFAULT 'ASSIGNED_DRIVER',
  contact_phone text
);
CREATE TABLE public.drivers (
  id uuid PRIMARY KEY,
  name text
);
CREATE TABLE public.lalamove_stops (
  id uuid PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.lalamove_orders(id),
  stop_index integer NOT NULL,
  address text,
  contact_name text,
  contact_phone text,
  remarks text
);

ALTER TABLE public.lalamove_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lalamove_stops ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lalamove_orders, public.drivers, public.lalamove_stops TO authenticated;
GRANT ALL ON public.lalamove_orders, public.drivers, public.lalamove_stops TO service_role;

CREATE POLICY "Operators can insert orders" ON public.lalamove_orders
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));
CREATE POLICY "Operators can update orders" ON public.lalamove_orders
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'))
WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')) AND public.current_aal2());
CREATE POLICY "Operators can view orders" ON public.lalamove_orders
FOR SELECT TO authenticated USING (true);
CREATE POLICY "Managers can insert drivers" ON public.drivers
FOR INSERT TO authenticated
WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2());
CREATE POLICY "Managers can update drivers" ON public.drivers
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'))
WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2());
CREATE POLICY "Operators can view drivers limited" ON public.drivers
FOR SELECT TO authenticated USING (true);
CREATE POLICY "Operators can insert stops" ON public.lalamove_stops
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));
CREATE POLICY "Managers can update stops" ON public.lalamove_stops
FOR UPDATE TO authenticated
USING ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2());
CREATE POLICY "Admins can delete stops" ON public.lalamove_stops
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin') AND public.current_aal2());
CREATE POLICY "Operators can view stops limited" ON public.lalamove_stops
FOR SELECT TO authenticated USING (true);

INSERT INTO public.lalamove_orders (id, contact_phone) VALUES
  ('00000000-0000-0000-0000-0000000000a1', '11988887777'),
  ('00000000-0000-0000-0000-0000000000a2', '11999998888');
INSERT INTO public.drivers (id, name) VALUES
  ('00000000-0000-0000-0000-0000000000d1', 'Motorista 1');
INSERT INTO public.lalamove_stops (id, order_id, stop_index, address, contact_name, contact_phone, remarks) VALUES
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 0, 'Rua A, 10', 'Ana', '11977776666', 'portaria'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', 1, 'Rua B, 20', 'Bruno', '11966665555', NULL),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a2', 0, 'Rua C, 30', 'Carla', '11955554444', NULL);