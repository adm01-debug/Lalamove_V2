-- ============================================================================
-- Etapa 050 (continuacao) - `webhook_events` ganha prazo de validade
--
-- O que faltava: a agregacao das recusas anonimas já existe (uma linha por
-- event_type por hora, `lalamove-webhook/signatureAggregate.ts`), mas nada
-- apaga linha nenhuma. Toda recusa de assinatura, todo replay barrado e todo
-- evento real ficam para sempre. Em producao a tabela recebia recusas
-- SIGNATURE_MISSING todo dia (59 em 04/12, 6 em 05/12) e nenhuma funcao de
-- limpeza a toca: `cleanup_old_observability_logs` e as rotinas de
-- `run_daily_cleanup` varrem outras tabelas.
--
-- Janelas: linha de recusa/replay/duplicado é diagnostico de seguranca, serve
-- para investigar ataque recente -> 90 dias (mesma janela das Web Vitals).
-- Linha de evento real e trilha do que a Lalamove mandou -> 180 dias, porque
-- é a memoria de um pedido depois do encerramento e da conferencia fiscal.
--
-- Horario 04:40: 03:00, 03:45, 03:50, 04:00, 04:15, 04:30 já estao ocupados
-- por rotinas vizinhas (docs/CRON_JOBS.md). 04:40 nao disputa a janela.
--
-- A guarda de existencia do pg_cron repete o formato de
-- 20261122130100_geo_foundation.sql:200: num banco reconstruido sem a extensao
-- o bloco e um no-op com WARNING, em vez de abortar a cadeia de migrations.
-- Reaplicar e seguro -- a funcao usa CREATE OR REPLACE e o job desagenda antes
-- de agendar.
--
-- Reversao: SELECT cron.unschedule('webhook-events-retencao');
--           DROP FUNCTION public.limpar_webhook_events_antigos();
-- ============================================================================

CREATE OR REPLACE FUNCTION public.limpar_webhook_events_antigos()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_apagados integer := 0;
  v_lote     integer;
BEGIN
  -- Recusas de origem anonima (assinatura ausente/invalida, replay, duplicado):
  -- 90 dias. Os agregados ficam com event_type de diagnostico e `processed`.
  LOOP
    DELETE FROM public.webhook_events
     WHERE id IN (
       SELECT id FROM public.webhook_events
        WHERE event_type IN ('SIGNATURE_MISSING', 'SIGNATURE_INVALID', 'REPLAY_REJECTED', 'DUPLICATE_IGNORED')
          AND received_at < now() - interval '90 days'
        LIMIT 5000
     );
    GET DIAGNOSTICS v_lote = ROW_COUNT;
    v_apagados := v_apagados + v_lote;
    EXIT WHEN v_lote < 5000;
  END LOOP;

  -- Eventos reais da Lalamove: 180 dias.
  LOOP
    DELETE FROM public.webhook_events
     WHERE id IN (
       SELECT id FROM public.webhook_events
        WHERE event_type NOT IN ('SIGNATURE_MISSING', 'SIGNATURE_INVALID', 'REPLAY_REJECTED', 'DUPLICATE_IGNORED')
          AND received_at < now() - interval '180 days'
        LIMIT 5000
     );
    GET DIAGNOSTICS v_lote = ROW_COUNT;
    v_apagados := v_apagados + v_lote;
    EXIT WHEN v_lote < 5000;
  END LOOP;

  RETURN v_apagados;
END;
$$;

COMMENT ON FUNCTION public.limpar_webhook_events_antigos() IS
  'Apaga webhook_events em lotes: recusas anonimas com mais de 90 dias, eventos reais com mais de 180. Chamada pelo cron webhook-events-retencao.';

REVOKE ALL ON FUNCTION public.limpar_webhook_events_antigos() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.limpar_webhook_events_antigos() TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'webhook-events-retencao') THEN
      PERFORM cron.unschedule('webhook-events-retencao');
    END IF;
    PERFORM cron.schedule(
      'webhook-events-retencao',
      '40 4 * * *',
      $cron$SELECT public.limpar_webhook_events_antigos()$cron$
    );
  ELSE
    RAISE WARNING 'pg_cron ausente: webhook-events-retencao nao agendado';
  END IF;
END $$;
