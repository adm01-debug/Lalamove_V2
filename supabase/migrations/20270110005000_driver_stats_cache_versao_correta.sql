-- Item 795: em banco recriado pelos migrations, `driver_stats_cache` nasce com o
-- formato LEGADO.
--
-- Causa: `20251226020000_create_materialized_views_cache.sql:15` cria a MV da
-- versao antiga (colunas `name`, `lalamove_id`, `status`) e
-- `20261122090000_cache_system_backend.sql:20` tenta a versao nova com
-- `CREATE MATERIALIZED VIEW IF NOT EXISTS`. Como a primeira ja criou o objeto, o
-- `IF NOT EXISTS` pula o novo SELECT e o banco fica com a versao antiga.
--
-- Producao tem a versao nova (confirmado em pg_attribute, 18/12/2026:
-- driver_name, driver_status, lalamove_driver_id ...), porque o objeto foi
-- recriado a mao em algum momento. Num ambiente recriado, a RPC
-- `driver_stats_manager` e a tela /cache-monitoring quebram ao listar motorista,
-- porque procuram `driver_name` e `driver_status`.
--
-- Correcao: aplica o mesmo DROP CASCADE que a migration original ja usava e cria
-- a versao nova, com o mesmo indice unico e os mesmos grants que
-- `20261228092100_driver_stats_cache_encerra_grant.sql` estabeleceu.
--
-- `is_whitelist`/`is_blacklist` e os indices por risco/status que a migration
-- de 26/12 previa NAO entram: `drivers` nao tem as colunas is_whitelisted e
-- is_blacklisted (o papel do motorista vive em `status`), e producao hoje tem
-- apenas o indice unico por driver_id (confirmado em pg_indexes, 18/12/2026).
-- Recriar o objeto igual a producao e o objetivo; inventar coluna nova aqui
-- faria o ambiente recriado divergir de novo.
--
-- Rollback: ver bloco no fim do arquivo.

DROP MATERIALIZED VIEW IF EXISTS public.driver_stats_cache CASCADE;

CREATE MATERIALIZED VIEW public.driver_stats_cache AS
SELECT
  d.id                                                          AS driver_id,
  d.name                                                        AS driver_name,
  d.lalamove_id                                                 AS lalamove_driver_id,
  d.phone,
  d.vehicle_plate,
  d.vehicle_type,
  d.status                                                      AS driver_status,
  d.risk_score,
  d.risk_level,
  COALESCE(d.total_deliveries, 0)                               AS total_deliveries,
  COALESCE(d.completed_deliveries, 0)                           AS completed_deliveries,
  COALESCE(d.cancelled_deliveries, 0)                           AS cancelled_deliveries,
  COALESCE(d.failed_deliveries, 0)                              AS failed_deliveries,
  COALESCE(d.rating, 0)                                         AS avg_rating,
  d.last_delivery_at,
  d.last_active_at,
  d.created_at                                                  AS driver_created_at,
  NOW()                                                         AS cached_at
FROM public.drivers d;

CREATE UNIQUE INDEX idx_driver_stats_cache_driver_id
  ON public.driver_stats_cache(driver_id);

-- Repoe a postura de acesso de 20261228092100: a MV carrega nome, telefone e
-- risco de todos os motoristas e nao aceita RLS, entao so service_role le.
revoke all on table public.driver_stats_cache from PUBLIC, anon, authenticated;
grant select on table public.driver_stats_cache to service_role;

-- Prova: a MV precisa ter as colunas da versao nova e nao ter as do formato
-- legado. Aborta para o deploy nao criar um banco que quebra a tela de cache.
DO $$
DECLARE faltando text; sobrando text;
BEGIN
  SELECT string_agg(c, ', ') INTO faltando
  FROM unnest(ARRAY['driver_name', 'driver_status', 'risk_level', 'avg_rating']) AS c
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.driver_stats_cache'::regclass AND attname = c AND attnum > 0
  );

  SELECT string_agg(c, ', ') INTO sobrando
  FROM unnest(ARRAY['name', 'lalamove_id', 'status']) AS c
  WHERE EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.driver_stats_cache'::regclass AND attname = c AND attnum > 0
  );

  IF faltando IS NOT NULL THEN
    RAISE EXCEPTION 'item 795: driver_stats_cache sem coluna(s) nova(s): %', faltando;
  END IF;
  IF sobrando IS NOT NULL THEN
    RAISE EXCEPTION 'item 795: driver_stats_cache ainda no formato legado: %', sobrando;
  END IF;
END $$;

-- Rollback (restaura a versao anterior, que exige a coluna `status` em drivers):
--   DROP MATERIALIZED VIEW IF EXISTS public.driver_stats_cache CASCADE;
--   CREATE MATERIALIZED VIEW public.driver_stats_cache AS
--     SELECT d.id AS driver_id, d.name, d.lalamove_id, d.lalamove_id AS lalamove_driver_id,
--            d.phone, d.vehicle_plate, d.vehicle_type, d.status, d.risk_score, d.risk_level,
--            (d.status = 'WHITELIST') AS is_whitelist, COALESCE(d.total_deliveries,0) AS total_deliveries,
--            COALESCE(d.completed_deliveries,0) AS completed_deliveries,
--            COALESCE(d.cancelled_deliveries,0) AS cancelled_deliveries,
--            COALESCE(d.failed_deliveries,0) AS failed_deliveries, COALESCE(d.rating,0) AS avg_rating,
--            d.last_delivery_at, d.last_active_at, d.created_at AS driver_created_at, NOW() AS cached_at
--     FROM public.drivers d;
--   CREATE UNIQUE INDEX idx_driver_stats_cache_driver_id ON public.driver_stats_cache(driver_id);
--   revoke all on table public.driver_stats_cache from PUBLIC, anon, authenticated;
--   grant select on table public.driver_stats_cache to service_role;
