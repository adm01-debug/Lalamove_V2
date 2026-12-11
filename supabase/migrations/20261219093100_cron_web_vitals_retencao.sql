-- ============================================================================
-- Etapa 100 (continuacao) - a retencao das Web Vitals passa a rodar sozinha
--
-- O que faltava: 20261219093000_web_vitals.sql criou
-- `public.limpar_web_vitals_antigas()`, deu GRANT EXECUTE a service_role e
-- escreveu "(cron diario)" no proprio comentario -- mas nenhuma migration
-- agendou o job. Sem agendamento a funcao nunca e chamada: `public.web_vitals`
-- cresce sem limite e a janela de 90 dias que a regra promete nao existe na
-- pratica. O beacon chega de todo navegador em producao, logo o crescimento
-- acompanha o trafego do cliente, nao o numero de operadores.
--
-- Horario 04:30: as rotinas de limpeza vizinhas ocupam 03:00, 03:45 (duas),
-- 03:50, 04:00 e domingo 04:15 (docs/CRON_JOBS.md). 04:30 nao disputa a janela
-- com nenhuma delas.
--
-- Nome do job: `web-vitals-retencao`. Nao colide com
-- `daily-cleanup-tokens-and-attempts` nem `weekly-cleanup-cron-logs`, os dois
-- nomes que 20261204200000_deduplica_crons_limpeza.sql removeu e que
-- scripts/ci/check-crons-deduplicados.unit.mjs proibe reagendar.
--
-- A guarda de existencia do pg_cron repete o formato de
-- 20261122130100_geo_foundation.sql:200: num banco reconstruido sem a extensao
-- o bloco e um no-op com WARNING, em vez de abortar a cadeia de migrations.
-- Reaplicar e seguro -- desagenda antes de agendar, entao o job nunca duplica.
--
-- A data do arquivo segue a dependencia, nao o calendario: a funcao nasce em
-- 20261219093000 e um nome menor que esse rodaria antes dela existir.
--
-- Reversao: SELECT cron.unschedule('web-vitals-retencao');
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'web-vitals-retencao') THEN
      PERFORM cron.unschedule('web-vitals-retencao');
    END IF;
    PERFORM cron.schedule(
      'web-vitals-retencao',
      '30 4 * * *',
      $cron$SELECT public.limpar_web_vitals_antigas()$cron$
    );
  ELSE
    RAISE WARNING 'pg_cron ausente: web-vitals-retencao nao agendado';
  END IF;
END $$;
