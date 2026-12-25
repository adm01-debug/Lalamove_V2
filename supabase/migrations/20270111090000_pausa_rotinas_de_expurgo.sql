-- Pausa as rotinas de expurgo: a regra é guardar tudo, sempre auditável.
-- Nada é apagado, agendamento nenhum é removido e nenhuma tabela muda. Pode rodar mais de uma vez.
--
-- Para religar (só com ordem do dono):
--   SELECT cron.alter_job(jobid, active := true) FROM cron.job
--    WHERE jobname IN ('cleanup_observability_logs_daily', 'cleanup-old-job-queue', 'prune-tracking-partitions', 'ui-navigation-retencao', 'web-vitals-retencao', 'notification_messages_scrub_bodies');
--
-- Rotinas que continuam rodando e só deixam de apagar. Para religar, recriar a função
-- com o trecho retirado abaixo:
--   cleanup_old_login_attempts: DELETE FROM blocked_ips WHERE is_permanent = false AND expires_at < now() - interval '1 day';

DO $pausa$
DECLARE
  r record;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RETURN;
  END IF;
  FOR r IN
    SELECT jobid FROM cron.job
     WHERE active AND jobname IN (
       'cleanup_observability_logs_daily',
       'cleanup-old-job-queue',
       'prune-tracking-partitions',
       'ui-navigation-retencao',
       'web-vitals-retencao',
       'notification_messages_scrub_bodies'
     )
  LOOP
    PERFORM cron.alter_job(r.jobid, active := false);
  END LOOP;
END
$pausa$;

CREATE OR REPLACE FUNCTION public.cleanup_old_login_attempts()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM login_attempts
  WHERE last_attempt_at < now() - interval '7 days';
  
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  
  -- Guardar tudo: o apagamento por idade foi retirado desta rotina.
  
  RETURN v_deleted;
END;
$function$;
