-- =============================================================================
-- Fecha RPCs SECURITY DEFINER que bypassavam a RLS e entregavam credencial/dado
-- interno a qualquer usuario `authenticated`.
--
-- 1) public.get_active_uapi_token()
--    Retorna `access_token`, `refresh_token` e `user_fid` da sessao UAPI da
--    Lalamove. A tabela `lalamove_uapi_sessions` tem RLS e so `service_role`
--    tem grant; a funcao, porem, era SECURITY DEFINER (com o privilegio do owner) com
--    EXECUTE para `authenticated` — ou seja, qualquer usuario logado (inclusive
--    motorista) podia ler a credencial da API de terceiro.
--    Unicos consumidores: edges `lalamove-uapi` (linhas 181 e 886), ambas com
--    `SUPABASE_SERVICE_ROLE_KEY`.
--
-- 2) public.get_pending_escalations()
--    Lista alertas CRITICAL/WARNING nao reconhecidos com titulo, mensagem e ids
--    de pedido/motorista. A policy de `alerts` restringe a leitura a
--    admin/manager/operator/viewer; a funcao entregava a qualquer authenticated.
--    Unico consumidor: edge `escalate-alerts` (service_role).
--
-- 3) public.claim_alert_notification(text, alert_type, integer)
--    Escreve em `alert_dedup` (INSERT/UPDATE) — permite suprimir notificacao de
--    alerta chamando a RPC em looping. Consumidores: `lalamove-token-refresh`,
--    `lalamove-gateway`, `send-notification`, todas com service_role.
--
-- Regra que fica: RPC SECURITY DEFINER que devolve credencial ou atravessa
-- tabela com RLS de papel especifico recebe GRANT so para `service_role`.
-- =============================================================================

REVOKE ALL ON FUNCTION public.get_active_uapi_token() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_pending_escalations() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_alert_notification(text, public.alert_type, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_active_uapi_token() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_pending_escalations() TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_alert_notification(text, public.alert_type, integer) TO service_role;

DO $$
DECLARE
  v_falhas text[] := '{}';
  v_sig text;
BEGIN
  FOREACH v_sig IN ARRAY ARRAY[
    'public.get_active_uapi_token()',
    'public.get_pending_escalations()',
    'public.claim_alert_notification(text, public.alert_type, integer)'
  ] LOOP
    IF has_function_privilege('anon', v_sig, 'EXECUTE') THEN
      v_falhas := v_falhas || (v_sig || ' ainda executavel por anon');
    END IF;
    IF has_function_privilege('authenticated', v_sig, 'EXECUTE') THEN
      v_falhas := v_falhas || (v_sig || ' ainda executavel por authenticated');
    END IF;
    IF NOT has_function_privilege('service_role', v_sig, 'EXECUTE') THEN
      v_falhas := v_falhas || (v_sig || ' sem EXECUTE para service_role — edge quebraria');
    END IF;
  END LOOP;

  IF array_length(v_falhas, 1) > 0 THEN
    RAISE EXCEPTION 'fechamento incompleto: %', array_to_string(v_falhas, ' | ');
  END IF;
END $$;