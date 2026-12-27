-- Minimo que a 20270110009500 usa, em banco proprio (ver run.sh). Colunas e tipos como em producao.
\set ON_ERROR_STOP on
DROP DATABASE IF EXISTS lalamove_telefone;
CREATE DATABASE lalamove_telefone;
\c lalamove_telefone
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO PUBLIC;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('teste.uid', true), '')::uuid $$;
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'operator', 'viewer');
CREATE FUNCTION public.current_aal2() RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT current_setting('teste.aal', true) = 'aal2' $$;
CREATE FUNCTION public.has_role(p_user uuid, p_role public.app_role) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT current_setting('teste.papel', true) = p_role::text $$;
CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY, customer_name text, customer_phone text,
  pickup_contact_name text, pickup_contact_phone text
);
CREATE TABLE public.lalamove_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.lalamove_orders(id) ON DELETE CASCADE,
  stop_index integer NOT NULL, contact_name text, contact_phone text
);
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
-- Pedido anterior a migration: o telefone dele tambem tem de ficar guardado.
INSERT INTO public.lalamove_orders VALUES
  ('00000000-0000-0000-0000-00000000000a', 'Cliente', '+5541900000001', NULL, NULL);
