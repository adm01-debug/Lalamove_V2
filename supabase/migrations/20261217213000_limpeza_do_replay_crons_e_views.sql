-- C-banco §4.1, §5.2, §5.3, §6.1 e §6.3 — o replay (banco recriado do zero a
-- partir de supabase/migrations) divergia da producao em cinco pontos. Em
-- producao nada disso existe; a correcao age so onde o defeito vive (replay e
-- ambientes novos), com guarda por IF EXISTS para ser idempotente.
--
-- Diagnostico em docs/auditorias/orfaos-e-pendencias-2026-12-14/itens.csv
-- (linhas 789, 792, 793, 795 e 797).

BEGIN;

-- ── §4.1: trigger de updated_at duplicado ───────────────────────────────────
-- job_queue: 20251226000003:81 cria `trigger_job_queue_updated_at` e
-- 20251226010000:102/20261122120200:70 derrubam `trigger_update_job_queue_updated_at`
-- — um nome que nunca existiu na tabela. Resultado no replay: os DOIS triggers
-- valendo ao mesmo tempo, com a rotina rodando duas vezes por UPDATE.
-- Fica o mais recente (`trigger_update_job_queue_updated_at`), cai o legado.
DROP TRIGGER IF EXISTS trigger_job_queue_updated_at ON public.job_queue;

-- saved_filters: ja resolvido em 20250102000001:56 (DROP antes do CREATE) —
-- sem acao aqui, registrado para nao voltar como pendencia.

-- ── §5.2: crons e materialized views legados que producao nao tem ───────────
-- Agendados em 20251226020000:358/365/372 e nunca desagendados.
DO $$
BEGIN
  -- Guard pelo objeto, nao pela extensao: ela pode estar ativa sem aparecer
  -- no catalogo de extensoes, e `cron.unschedule` so existe quando esta ativa.
  IF to_regclass('cron.job') IS NOT NULL THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname IN (
      'refresh-driver-stats-cache',
      'refresh-delivery-hourly-stats',
      'refresh-risk-distribution'
    );
  END IF;
END $$;

DROP MATERIALIZED VIEW IF EXISTS public.delivery_hourly_stats_cache;
DROP MATERIALIZED VIEW IF EXISTS public.risk_level_distribution_cache;

-- ── §5.3: a mesma limpeza rodava duas vezes por dia ───────────────────────
-- 20251226010001:331 agendou 'cleanup-processing-logs'; 20261204140000:16
-- agendou 'cleanup_processing_logs_daily' e so desagendou o proprio nome.
DO $$
BEGIN
  -- Guard pelo objeto, nao pela extensao: ela pode estar ativa sem aparecer
  -- no catalogo de extensoes, e `cron.unschedule` so existe quando esta ativa.
  IF to_regclass('cron.job') IS NOT NULL THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'cleanup-processing-logs';
  END IF;
END $$;

-- ── §6.1: driver_stats_cache nascia no formato legado no replay ────────────
-- 20251226020000:15 cria a versao antiga (name/status/is_whitelist) e
-- 20261122090000:20 usa CREATE MATERIALIZED VIEW IF NOT EXISTS, que nao troca
-- a existente. A RPC driver_stats_manager (20261228092000) le driver_name,
-- completed_deliveries e avg_rating — colunas que so existem na versao nova.
--
-- Em producao a view ja e a nova: se ela ja tem `driver_name`, nao se mexe.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_matviews WHERE schemaname = 'public' AND matviewname = 'driver_stats_cache'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'driver_stats_cache' AND column_name = 'driver_name'
  ) THEN
    DROP MATERIALIZED VIEW public.driver_stats_cache;
  END IF;
END $$;

-- ── §6.3: views sem security_invoker ignoravam a RLS da origem ─────────────
-- 20261228120000 corrigiu so cache_status; estas duas ficaram de fora.
ALTER VIEW IF EXISTS public.job_queue_stats SET (security_invoker = true);
ALTER VIEW IF EXISTS public.cron_job_run_history SET (security_invoker = true);

COMMIT;
