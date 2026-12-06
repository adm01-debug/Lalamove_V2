-- ============================================================================
-- Etapa 302 — as rotinas de espelho passam a rodar sozinhas
--
-- Causa: `singu-sync` (etapa 300, PR #786) e `dp-sync` (etapa 301, PR #787)
-- foram escritas e deployadas, mas NINGUEM chama. Nao ha botao na UI e nao
-- ha cron: as abas Clientes/Transportadoras/Fornecedores e Colaboradores de
-- /external-data nascem vazias para sempre.
--
-- O disparo usa public.invoke_edge (migration 20261128150000), que resolve
-- URL e chave no vault em tempo de execucao — o segredo nunca entra em
-- cron.job.command. requireRole libera o Bearer de service_role sem consultar
-- user_roles, entao o job nao precisa de conta humana.
--
-- Horarios desencontrados: o Singu e a base operacional (de hora em hora, no
-- minuto 5); o DP muda pouco (2x ao dia, 06h07 e 18h07 UTC). O primeiro
-- disparo acontece na propria aplicacao desta migration, para nao esperar
-- ate uma hora pelas abas.
--
-- Aditiva e idempotente: unschedule antes de schedule, e invoke_edge so e
-- chamada quando vault.dispatcher_key existe.
--
-- REVERTER: SELECT cron.unschedule('singu-sync-espelho');
--           SELECT cron.unschedule('dp-sync-espelho');
-- ============================================================================

DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'singu-sync-espelho') THEN
    PERFORM cron.unschedule('singu-sync-espelho');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'dp-sync-espelho') THEN
    PERFORM cron.unschedule('dp-sync-espelho');
  END IF;
END
$do$;

SELECT cron.schedule(
  'singu-sync-espelho',
  '5 * * * *',
  $cron$SELECT public.invoke_edge('singu-sync');$cron$
);

SELECT cron.schedule(
  'dp-sync-espelho',
  '7 6,18 * * *',
  $cron$SELECT public.invoke_edge('dp-sync');$cron$
);

-- Primeira carga imediata (o cron so rodaria no proximo horario cheio).
DO $carga$
BEGIN
  IF EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'dispatcher_key') THEN
    PERFORM public.invoke_edge('singu-sync');
    PERFORM public.invoke_edge('dp-sync');
  ELSE
    RAISE WARNING 'espelhos: vault.dispatcher_key ausente, primeira carga nao disparada';
  END IF;
END
$carga$;