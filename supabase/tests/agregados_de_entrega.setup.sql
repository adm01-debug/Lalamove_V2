-- Banco proprio para as RPCs de agregados (20261226161604): as tabelas de
-- 00_stubs.sql nao tem as colunas nem os enums que elas leem.
-- run.sh concatena este arquivo, a migration real, o fixture e o .test.sql.
\set ON_ERROR_STOP on

DROP DATABASE IF EXISTS teste_agregados;
CREATE DATABASE teste_agregados;
\connect teste_agregados

DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TYPE public.order_status AS ENUM (
  'PENDING','MATCHED','ON_GOING','PICKED_UP','COMPLETED','CANCELLED','REJECTED','EXPIRED',
  'QUOTED','ASSIGNING_DRIVER','DELIVERING');
CREATE TYPE public.vehicle_type AS ENUM ('MOTORCYCLE','CAR','VAN','TRUCK');

CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY,
  status public.order_status NOT NULL,
  vehicle_type public.vehicle_type NOT NULL,
  driver_id uuid,
  scheduled_at timestamptz,
  estimated_delivery timestamptz,
  actual_delivery timestamptz,
  created_at timestamptz NOT NULL,
  pickup_latitude decimal(10,8),
  pickup_longitude decimal(11,8),
  delivery_latitude decimal(10,8),
  delivery_longitude decimal(11,8),
  delivery_address text NOT NULL
);
-- Policy de mentira: serve so para provar que as funcoes passam pela RLS.
ALTER TABLE public.lalamove_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY ve_quem_tem_papel ON public.lalamove_orders
  FOR SELECT TO authenticated USING (current_setting('teste.papel', true) = 'operador');
GRANT SELECT ON public.lalamove_orders TO authenticated, anon;
