-- ============================================================================
-- Baseline Lalamove V2: public.geo_blocks (idempotente)
-- ----------------------------------------------------------------------------
-- DRIFT: nenhuma migration do repo cria `geo_blocks`. A tabela existe em
-- producao (criada fora do versionamento — sync Lovable/painel) e as migrations
-- so a referenciam:
--   20260108144121:218-231  DROP POLICY "Authenticated users can manage geo blocks"
--                           + CREATE POLICY admin INSERT/UPDATE/DELETE
--   20260711185011:9        CREATE INDEX idx_geo_blocks_blocked_by
--   20260711194822:4-7      FK geo_blocks_blocked_by_fkey -> auth.users ON DELETE SET NULL
--   20260813143344:7-8      DROP INDEX idx_geo_blocks_country (UNIQUE ja cobre)
--   20261121100000:28       COMMENT ON TABLE
-- CONSEQUENCIA: num banco novo (make db-reset / Postgres descartavel) o
-- `CREATE POLICY` da 20260108144121 aborta com 42P01 e o reset nunca termina —
-- por isso toda DDL precisava ser testada direto na producao.
--
-- Shape extraido de src/integrations/supabase/types.ts (tipo gerado do banco
-- real) e das duas constraints que outras migrations nomeiam
-- (geo_blocks_country_code_key UNIQUE, geo_blocks_blocked_by_fkey).
-- 100% idempotente: em producao vira no-op e nao altera o acesso real.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.geo_blocks (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code text NOT NULL UNIQUE,
  country_name text NOT NULL,
  is_blocked   boolean NOT NULL DEFAULT true,
  block_type   text NOT NULL DEFAULT 'permanent',
  reason       text,
  blocked_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- Normalizacao para o caso de a tabela ja existir com shape parcial.
ALTER TABLE public.geo_blocks
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

-- A UNIQUE por country_code e pre-requisito do indice de 20260711185011.
CREATE UNIQUE INDEX IF NOT EXISTS geo_blocks_country_code_key
  ON public.geo_blocks (country_code);

ALTER TABLE public.geo_blocks ENABLE ROW LEVEL SECURITY;

-- Iguala as 5 policies verificadas em producao (docs/pendencias/P-08:
-- admin ALL/INSERT/UPDATE/DELETE + manager SELECT). Cada uma so e criada se
-- nao existir, entao nada e dropado nem recriado em producao.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='geo_blocks' AND policyname='Admins can manage geo blocks') THEN
    CREATE POLICY "Admins can manage geo blocks" ON public.geo_blocks
      FOR ALL TO authenticated
      USING (public.has_role(auth.uid(), 'admin'))
      WITH CHECK (public.has_role(auth.uid(), 'admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='geo_blocks' AND policyname='Admins can insert geo blocks') THEN
    CREATE POLICY "Admins can insert geo blocks" ON public.geo_blocks
      FOR INSERT TO authenticated
      WITH CHECK (public.has_role(auth.uid(), 'admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='geo_blocks' AND policyname='Admins can update geo blocks') THEN
    CREATE POLICY "Admins can update geo blocks" ON public.geo_blocks
      FOR UPDATE TO authenticated
      USING (public.has_role(auth.uid(), 'admin'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='geo_blocks' AND policyname='Admins can delete geo blocks') THEN
    CREATE POLICY "Admins can delete geo blocks" ON public.geo_blocks
      FOR DELETE TO authenticated
      USING (public.has_role(auth.uid(), 'admin'));
  END IF;

  -- SELECT de manager que o codigo do repo nao versionava. GeoBlockingPage.tsx
  -- le a tabela com o usuario logado; sem esta policy a tela fica vazia para
  -- manager e o controle de bloqueio geografico nao e auditavel pelo codigo.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='geo_blocks' AND policyname='Managers can view geo blocks') THEN
    CREATE POLICY "Managers can view geo blocks" ON public.geo_blocks
      FOR SELECT TO authenticated
      USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));
  END IF;
END $$;

COMMENT ON TABLE public.geo_blocks IS 'Bloqueios geograficos por pais (permanente ou temporario).';
