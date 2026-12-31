-- Banco proprio para `get_sla_metrics`: 00_stubs.sql nao tem as colunas que ela le.
\set ON_ERROR_STOP on

DROP DATABASE IF EXISTS teste_sla;
CREATE DATABASE teste_sla;
\connect teste_sla

DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TYPE public.order_status AS ENUM (
  'PENDING','MATCHED','ON_GOING','PICKED_UP','COMPLETED','CANCELLED','REJECTED','EXPIRED',
  'QUOTED','ASSIGNING_DRIVER','DELIVERING');

CREATE TABLE public.lalamove_orders (
  status public.order_status NOT NULL,
  created_at timestamptz NOT NULL,
  scheduled_at timestamptz,
  actual_delivery timestamptz,
  estimated_delivery timestamptz,
  delay_minutes integer
);
SET TIME ZONE 'UTC';
