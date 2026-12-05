-- Etapa 259 (B-039): remove os agendamentos duplicados das rotinas de limpeza.
--
-- A migration de 09/01/2026 ja havia agendado as duas rotinas:
--   daily-cleanup-tokens-and-attempts (03:00) -> run_daily_cleanup_with_logging()
--   weekly-cleanup-cron-logs          (04:00 dom) -> cleanup_old_cron_logs()
-- A de 12/07/2026 agendou "as rotinas que existiam sem cron job associado" e
-- criou um segundo par com nomes diferentes chamando exatamente as mesmas funcoes.
-- Cada arquivo so desagenda o proprio nome, entao os dois pares conviveram.
--
-- Ficam os nomes mais recentes (daily-cleanup-with-logging 03:45 e
-- cleanup-old-cron-logs domingo 04:15); os antigos saem. Idempotente e seguro
-- se o job ja nao existir.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'daily-cleanup-tokens-and-attempts') THEN
    PERFORM cron.unschedule('daily-cleanup-tokens-and-attempts');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'weekly-cleanup-cron-logs') THEN
    PERFORM cron.unschedule('weekly-cleanup-cron-logs');
  END IF;
END $$;

-- Fecha a porta para uma futura migration reagendar os nomes antigos por engano.
COMMENT ON FUNCTION public.run_daily_cleanup_with_logging() IS
  'Limpeza diaria de tokens expirados e tentativas de login antigas, com registro em cron_job_logs. Agendada por daily-cleanup-with-logging (03:45 UTC). O job antigo daily-cleanup-tokens-and-attempts foi removido na migration de deduplicacao (etapa 259).';