-- E407: banco proprio com a mesma estrutura que a migration do teto usa (auth.uid/jwt,
-- has_role lendo user_roles, current_aal2 lendo o aal do JWT, enum app_role). A regra
-- vem da migration aplicada pelo run.sh; aqui so existe o alicerce.
\set ON_ERROR_STOP on
DROP DATABASE IF EXISTS lalamove_teto_corrida;
CREATE DATABASE lalamove_teto_corrida;
\c lalamove_teto_corrida
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO PUBLIC;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
  $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'operator', 'viewer');
CREATE FUNCTION public.current_aal2() RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT coalesce((auth.jwt() ->> 'aal') = 'aal2', false) $$;
CREATE TABLE public.user_roles (
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz
);
GRANT SELECT ON public.user_roles TO authenticated, anon;
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role AND is_active = true
      AND (expires_at IS NULL OR expires_at > now()) AND auth.uid() = _user_id
  )
$function$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO PUBLIC, anon, authenticated, service_role;
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-00000000aa01', 'admin'),
  ('00000000-0000-0000-0000-00000000aa02', 'manager'),
  ('00000000-0000-0000-0000-00000000aa03', 'operator'),
  ('00000000-0000-0000-0000-00000000aa04', 'viewer');
CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'PENDING'
);
