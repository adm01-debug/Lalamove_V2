-- Item 791: `cleanup_observability_logs_daily` e `rollup-contract-version-usage`
-- rodam em producao (consultado em cron.job em 18/12/2026: '15 3 * * *' e
-- '30 0 3 * *') mas nenhuma migration os agenda. A migration de 04/12 apenas os
-- cita em comentario, assumindo que ja existiam. Em banco recriado pelos
-- migrations, os logs de observabilidade crescem sem limite e o resumo mensal de
-- uso de contrato nunca e gerado.
--
-- Horarios idênticos aos de producao, para que o ambiente recriado fique igual.
-- Idempotente: desagenda antes de agendar, porque producao ja tem os dois jobs.
--
-- Rollback:
--   SELECT cron.unschedule('cleanup_observability_logs_daily');
--   SELECT cron.unschedule('rollup-contract-version-usage');

DO $$
BEGIN
  PERFORM cron.unschedule('cleanup_observability_logs_daily')
  WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup_observability_logs_daily');
  PERFORM cron.unschedule('rollup-contract-version-usage')
  WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'rollup-contract-version-usage');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'cleanup_observability_logs_daily',
  '15 3 * * *',
  $$SELECT public.cleanup_old_observability_logs(30, 14);$$
);

SELECT cron.schedule(
  'rollup-contract-version-usage',
  '30 0 3 * *',
  $$SELECT public.rollup_contract_version_usage(90);$$
);

-- Prova: os dois jobs precisam existir depois do bloco acima. Aborta a transacao
-- para que o deploy perceba a falha em vez de criar um banco sem limpeza de log.
DO $$
DECLARE faltando int;
BEGIN
  SELECT count(*) INTO faltando
  FROM (VALUES ('cleanup_observability_logs_daily'), ('rollup-contract-version-usage')) AS esperado(nome)
  WHERE NOT EXISTS (SELECT 1 FROM cron.job j WHERE j.jobname = esperado.nome);

  IF faltando > 0 THEN
    RAISE EXCEPTION 'item 791: % cron(s) nao foram agendados', faltando;
  END IF;
END $$;
