-- ============================================================================
-- Item 557 (AI-2.2) - cotacao persistida: fechar o que venceu.
--
-- A cotacao da Lalamove dura 5 minutos (QUOTATION_TTL_MS na edge). A tabela
-- `lalamove_quotations` guarda `expires_at`, mas sem alguem rodando o UPDATE a
-- linha ficaria `QUOTED` para sempre e a tela mostraria cotacao "aberta" que a
-- Lalamove ja recusa.
--
-- `marcar_cotacoes_vencidas()` existe desde a 20261217200000; esta migration
-- so a coloca na agenda. Intervalo de 5 min e o mesmo da validade: uma cotacao
-- nunca fica mais de uma janela marcada como aberta depois de vencer.
--
-- Idempotente: unschedule antes de schedule.
--
-- REVERTER: SELECT cron.unschedule('cotacoes-vencidas');
-- ============================================================================

REVOKE EXECUTE ON FUNCTION public.marcar_cotacoes_vencidas() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marcar_cotacoes_vencidas() TO service_role;

DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cotacoes-vencidas') THEN
    PERFORM cron.unschedule('cotacoes-vencidas');
  END IF;
END
$do$;

SELECT cron.schedule(
  'cotacoes-vencidas',
  '*/5 * * * *',
  $cron$SELECT public.marcar_cotacoes_vencidas();$cron$
);