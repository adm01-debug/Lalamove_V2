-- TAREFA do coordenador (mural 15/12 15:25): segundo lote das limpezas
-- automaticas. Tira da agenda SO as rotinas listadas em
-- ~/projetos/_docs/ECOSSISTEMA-COORDENACAO/SEGURANCA/LIMPEZAS-AUTOMATICAS.md
-- (secao 15/12 15:35), linhas do Lalamove:
--
--   cleanup_audit_logs_daily  -> apaga auth_logs (retencao configuravel)
--   webhook-events-retencao   -> apaga webhook_events recusados (90 dias)
--
-- As FUNCOES ficam: nenhuma foi apagada, so saiu da agenda. Se a retencao
-- voltar a ser desejada, basta `cron.schedule` de novo com o mesmo comando.
--
-- Por nome literal (cron.unschedule por jobname nao aceita dois jobs) e antes
-- por jobid, para so desligar o que realmente executa a funcao alvo: um
-- jobname igual apontando para outra coisa continua intocado.
DO $$
DECLARE
  v_alvos text[] := ARRAY['cleanup_old_audit_logs', 'limpar_webhook_events_antigos'];
  v_job   record;
BEGIN
  FOR v_job IN
    SELECT j.jobid, j.jobname, j.command
    FROM cron.job j
    WHERE j.jobname IN ('cleanup_audit_logs_daily', 'webhook-events-retencao')
  LOOP
    IF EXISTS (
      SELECT 1 FROM unnest(v_alvos) a WHERE v_job.command ILIKE '%' || a || '%'
    ) THEN
      PERFORM cron.unschedule(v_job.jobid);
      RAISE NOTICE 'limpezas automaticas: job % (%, %) saiu da agenda',
        v_job.jobname, v_job.jobid, v_job.command;
    ELSE
      RAISE NOTICE 'limpezas automaticas: job % (%, %) preservado, comando nao e alvo',
        v_job.jobname, v_job.jobid, v_job.command;
    END IF;
  END LOOP;
END;
$$;
