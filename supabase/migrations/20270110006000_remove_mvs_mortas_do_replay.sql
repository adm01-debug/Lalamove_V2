-- Item 792 (parte das materialized views): `delivery_hourly_stats_cache` e
-- `risk_level_distribution_cache` sao criadas por
-- `20251226020000_create_materialized_views_cache.sql` (linhas 127 e 155) mas
-- NAO existem em producao (confirmado em pg_class, 18/12/2026: as MVs do
-- schema public sao apenas delivery_metrics_cache, driver_stats_cache e
-- hourly_metrics_cache).
--
-- Ninguem consome as duas: nao ha referencia em src/, supabase/functions/,
-- scripts/, em nenhuma funcao (pg_proc.prosrc) nem em view alguma (pg_views).
-- As MVs vencedoras do mesmo assunto estao em 20261122090000:
-- delivery_metrics_cache e hourly_metrics_cache.
--
-- Efeito hoje: um banco recriado pelos migrations cria dois objetos que
-- producao nao tem, e o replay diverge do ambiente real. Sem consumidor, nao
-- ha trabalho util a cada `refresh-cache-views`.
--
-- Retirada reversivel: para voltar, basta reexecutar o CREATE MATERIALIZED VIEW
-- correspondente de 20251226020000 (linhas 127 e 155) mais o indice unico.

DROP MATERIALIZED VIEW IF EXISTS public.delivery_hourly_stats_cache;
DROP MATERIALIZED VIEW IF EXISTS public.risk_level_distribution_cache;

-- Prova: as duas nao podem existir depois do bloco acima; se sobrar alguma o
-- deploy precisa falhar, porque o objeto segue divergindo de producao.
DO $$
DECLARE sobrando text;
BEGIN
  SELECT string_agg(relname, ', ') INTO sobrando
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relkind = 'm'
    AND relname IN ('delivery_hourly_stats_cache', 'risk_level_distribution_cache');

  IF sobrando IS NOT NULL THEN
    RAISE EXCEPTION 'item 792: MV morta ainda existe no replay: %', sobrando;
  END IF;
END $$;
