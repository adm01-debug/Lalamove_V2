-- Minimo que a 20261230140000 usa, em banco proprio (ver run.sh). Colunas e tipos como em producao.
-- Se o '\c' cair no banco errado (vazio), o DROP abaixo e os CREATE falham com 'ja existe'.
\set ON_ERROR_STOP on
DROP DATABASE IF EXISTS lalamove_arquiva;
CREATE DATABASE lalamove_arquiva;
\c lalamove_arquiva
DROP DATABASE IF EXISTS lalamove_arquiva_portao;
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
CREATE FUNCTION public.has_role(p_user uuid, p_role public.app_role) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT current_setting('teste.papel', true) = p_role::text $$;
CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY,
  lalamove_status text
);
CREATE TABLE public.drivers (
  id uuid PRIMARY KEY
);
INSERT INTO public.lalamove_orders (id, lalamove_status) VALUES
  ('00000000-0000-0000-0000-000000000001', 'ASSIGNED_DRIVER'),
  ('00000000-0000-0000-0000-000000000002', 'ASSIGNED_DRIVER');
INSERT INTO public.drivers (id) VALUES ('00000000-0000-0000-0000-0000000000d1');
