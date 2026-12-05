-- ============================================================================
-- Etapa 105 — cron de rotacao dos tokens Bitrix24 (rotate-tokens)
--
-- Problema: a edge function rotate-tokens tem todo o fluxo de rotacao pronto
-- (busca tokens que expiram em 2h, renova via Bitrix24, grava de volta), mas
-- nao havia nenhum agendamento. A migration 20261206170000_tokens_sincronizados
-- grava bitrix24_tokens.expires_at e mostra um badge "Expira em X" no painel,
-- e esse prazo nunca era renovado: a integracao vencia e caia.
--
-- Como o cron chama a funcao:
--   * public.invoke_edge() (etapa 016) resolve URL e chave do vault em tempo de
--     execucao, entao cron.job.command fica literal, sem segredo (a 20261128150000
--     fechou o vazamento que expunha a chave via get_cron_jobs_status).
--   * O header chega como 'Authorization: Bearer <publishable key>', que NAO e
--     igual ao SUPABASE_SERVICE_ROLE_KEY. Por isso rotate-tokens aceita a chamada
--     pelo isServiceRoleCaller (JWT com claim role=service_role) antes de exigir
--     admin com MFA — sem isso o cron receberia 403 e nao rotacionaria nada.
--
-- Horario: 05 minutos de cada hora. Os tokens sao renovados quando faltam menos
-- de 2 horas, entao rodar de hora em hora cobre a janela com folga e nao
-- concorre com os jobs de minuto (* * * * *) nem com o Lalamove (:17).
--
-- REVERTER (passo de volta): select cron.unschedule('bitrix24_rotate_tokens_hourly');
-- ============================================================================

DO $cron$
DECLARE
  v_cmd text;
BEGIN
  v_cmd := format('select public.invoke_edge(%L, %L::jsonb)', 'rotate-tokens', '{}');

  PERFORM cron.unschedule('bitrix24_rotate_tokens_hourly')
   WHERE EXISTS (
     SELECT 1 FROM cron.job WHERE jobname = 'bitrix24_rotate_tokens_hourly'
   );

  PERFORM cron.schedule('bitrix24_rotate_tokens_hourly', '5 * * * *', v_cmd);
END $cron$;

-- ----------------------------------------------------------------------------
-- Verificacao pos-apply (rodar no SQL editor):
--   select jobname, schedule, command, active from cron.job
--    where jobname = 'bitrix24_rotate_tokens_hourly';
--   -- command = select public.invoke_edge('rotate-tokens', '{}'::jsonb)  (sem chave)
--
--   -- depois de rodar o job (ou no horario cheio), a chamada tem que ser 200:
--   select status_code, content
--     from net._http_response
--    order by created desc limit 5;
--
--   -- e o token mais antigo deve ter o expires_at renovado:
--   select id, expires_at, updated_at from public.bitrix24_tokens
--    order by expires_at limit 3;
-- ============================================================================