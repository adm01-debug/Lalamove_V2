-- ============================================================================
-- Etapa 240 (cadeia de migrations do zero): geo_blocks nunca foi versionada
-- ----------------------------------------------------------------------------
-- public.geo_blocks existe em producao e e usada por GeoBlockingPage.tsx, mas
-- nenhuma migration a cria: o supabase db reset quebrava em
-- 20260108144121_4432fc97 (DROP POLICY ... ON public.geo_blocks -> 42P01) e,
-- depois, em 20260711194822 e 20260711185011.
--
-- Colunas e tipos replicam o contrato ja publicado em
-- src/integrations/supabase/types.ts (tabela geo_blocks). Idempotente e
-- nao-destrutiva: em producao a tabela ja existe e nada e alterado.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.geo_blocks (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code text        NOT NULL,
  country_name text        NOT NULL,
  is_blocked   boolean     NOT NULL DEFAULT true,
  block_type   text        NOT NULL DEFAULT 'blocklist',
  reason       text,
  expires_at   timestamptz,
  blocked_by   uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS geo_blocks_country_code_key
  ON public.geo_blocks (country_code);

CREATE INDEX IF NOT EXISTS idx_geo_blocks_blocked_by
  ON public.geo_blocks (blocked_by);

ALTER TABLE public.geo_blocks ENABLE ROW LEVEL SECURITY;

-- As policies abaixo sao (re)criadas em 20260108144121; aqui apenas garantimos
-- que a tabela possa receber aqueles DROP POLICY ... ON public.geo_blocks.
DROP POLICY IF EXISTS "Authenticated users can manage geo blocks" ON public.geo_blocks;
DROP POLICY IF EXISTS "Admins can insert geo blocks" ON public.geo_blocks;
DROP POLICY IF EXISTS "Admins can update geo blocks" ON public.geo_blocks;
DROP POLICY IF EXISTS "Admins can delete geo blocks" ON public.geo_blocks;

COMMENT ON TABLE public.geo_blocks IS 'Bloqueios geograficos por pais (permanente ou temporario).';
-- ============================================================================
-- is_country_blocked: mesma lacuna de versionamento de geo_blocks
-- ----------------------------------------------------------------------------
-- A funcao existe em producao (src/integrations/supabase/types.ts declara
-- is_country_blocked(_country_code text) returns boolean) mas nenhuma migration
-- a criava; 20260711184140 falhava no REVOKE com 42883.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_country_blocked(_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.geo_blocks
        WHERE upper(country_code) = upper(_country_code)
          AND is_blocked = true
          AND (expires_at IS NULL OR expires_at > now())
    )
$$;

REVOKE ALL ON FUNCTION public.is_country_blocked(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_country_blocked(TEXT) TO service_role;