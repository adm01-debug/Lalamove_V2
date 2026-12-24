-- Recupera o que as PRs #1632 e #1635 corrigiam e que a consolidacao na
-- #1677 deixou de fora. Nasce depois de 20261219120000, entao roda sobre o
-- mesmo banco que as 6 migrations (a #1677 aplica antes). Idempotente.
--
-- 1) Cota Mapbox (#1635): `tilequery` ficou com free_quota_month = 0 e
--    unit_cost_per_1000 = 2.00 (valor do isochrone). Tabela oficial da Mapbox:
--    100.000 requisicoes gratis por mes, US$ 1,50/1k depois disso.
--    A #1677 igualou a faixa gratis aos demais SKUs mas manteve o preco errado.
--
-- 2) Job de ETA (#1632): `cron.alter_job(25, ...)` depende de o jobid 25 ser o
--    `geo-jobs-refresh`. Se a producao reordenar os jobs, o schedule e aplicado
--    no job errado (ou falha). Reagenda pelo jobname/comando, criando o job se
--    ele nao existir.

-- ── 1. tilequery: preco e faixa gratis corretos ──────────────────────────────
UPDATE public.geo_price_list
   SET free_quota_month    = 100000,
       unit_cost_per_1000  = 1.50,
       note                = 'Tilequery API (por requisicao; 100k/mes gratis; US$ 1,50/1k acima)',
       updated_at          = now()
 WHERE provider = 'mapbox'
   AND sku = 'tilequery';

-- ── 2. cron do geo-jobs-refresh: reagenda pelo nome, nao pelo jobid ──────────
DO $$
DECLARE
  v_jobid bigint;
BEGIN
  SELECT jobid INTO v_jobid
    FROM cron.job
   WHERE jobname = 'geo-jobs-refresh'
      OR command ILIKE '%public.refresh_geo_jobs()%'
   LIMIT 1;

  IF v_jobid IS NOT NULL THEN
    PERFORM cron.alter_job(job_id := v_jobid, schedule := '* * * * *');
  ELSE
    PERFORM cron.schedule('geo-jobs-refresh', '* * * * *', 'SELECT public.refresh_geo_jobs();');
  END IF;
END
$$;
