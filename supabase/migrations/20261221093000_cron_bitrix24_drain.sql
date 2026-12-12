-- ============================================================================
-- Etapa 303 — a fila do Bitrix24 passa a ser drenada sozinha (QA-218 / AR-6)
--
-- Causa: `bitrix24-process-queue` foi escrita e deployada, mas ninguem a chama
-- alem do botao manual em src/pages/Bitrix24Page.tsx. `cron.job` em producao
-- tinha 21 jobs e nenhum tocava `bitrix24_sync`: as linhas `sync_status =
-- 'pending'` gravadas pelo sync de status ficariam paradas para sempre, e o
-- pedido nunca refletia no CRM.
--
-- O disparo usa public.invoke_edge (migration 20261128150000), que resolve URL
-- e chave no vault em tempo de execucao — o segredo nunca entra em
-- cron.job.command. O guard `WHERE EXISTS` evita invocar a edge a cada 5 min
-- quando nao ha nada pendente (hoje `bitrix24_sync` tem 0 linhas), entao o job
-- custa uma consulta indexada e nenhuma invocacao vazia.
--
-- Aditiva e idempotente: unschedule antes de schedule.
--
-- REVERTER: SELECT cron.unschedule('bitrix24-process-queue-drain');
-- ============================================================================

DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'bitrix24-process-queue-drain') THEN
    PERFORM cron.unschedule('bitrix24-process-queue-drain');
  END IF;
END
$do$;

SELECT cron.schedule(
  'bitrix24-process-queue-drain',
  '*/5 * * * *',
  $cron$SELECT public.invoke_edge('bitrix24-process-queue')
         WHERE EXISTS (
           SELECT 1 FROM public.bitrix24_sync WHERE sync_status = 'pending'
         );$cron$
);