-- ============================================================================
-- Etapa 105 / M-026 ? rotate-tokens nunca foi agendado
--
-- Problema: supabase/functions/rotate-tokens/index.ts existe para renovar os
-- tokens OAuth2 do Bitrix24 antes de expirarem (janela de 2h), mas nenhum
-- pg_cron a chamava. Os tokens so eram renovados quando uma chamada de
-- bitrix24-sync chegava com o access_token ja vencido.
--
-- Correcao: agenda a funcao de hora em hora usando public.invoke_edge
-- (20261128150000), que resolve a chave do vault em tempo de execucao e
-- mantem cron.job.command sem segredo. O gate da funcao passou a exigir
-- service_role, que e exatamente o que invoke_edge envia.
--
-- REVERTER: PERFORM cron.unschedule('rotate-bitrix24-tokens');
-- ============================================================================

DO $r$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'rotate-bitrix24-tokens') THEN
    PERFORM cron.unschedule('rotate-bitrix24-tokens');
  END IF;
  PERFORM cron.schedule('rotate-bitrix24-tokens', '41 * * * *',
    'select public.invoke_edge(''rotate-tokens'', ''{}''::jsonb);');
END $r$;
