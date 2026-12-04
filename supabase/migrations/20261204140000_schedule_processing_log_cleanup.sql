-- Etapa 171 (M-078): `public.cleanup_processing_logs()` foi criada em
-- 20261123160000_job_queue_processing_log.sql:28-41 mas nunca foi agendada.
-- `process_job_queue` grava uma linha por execucao (a cada minuto, ver
-- process-job-queue) e nada poda a tabela: medido em 03/12/2026, 17.380 linhas
-- desde 22/11. `cleanup_observability_logs_daily` e `rollup-contract-version-usage`
-- ja estao agendados (15 3 * * * e 30 0 3 * *), por isso nao entram aqui.

-- Agendar job diario (idempotente): remove agendamento anterior se existir.
DO $$
BEGIN
  PERFORM cron.unschedule('cleanup_processing_logs_daily')
  WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup_processing_logs_daily');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'cleanup_processing_logs_daily',
  '35 3 * * *',
  $$SELECT public.cleanup_processing_logs();$$
);