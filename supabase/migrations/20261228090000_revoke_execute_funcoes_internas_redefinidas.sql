-- Least privilege voltou a furar em 10 funcoes internas.
--
-- Sintoma medido em producao (/advisors/security e pg_proc): 10 funcoes com
-- SECURITY DEFINER aceitam EXECUTE de `anon` na API REST publica, e a chave
-- anon vai no bundle do front. Duas delas tem efeito destrutivo imediato:
--   * lgpd_esquecer_telefone(p_phone): apaga telefone e texto de mensagens de
--     QUALQUER motorista -- basta conhecer o numero;
--   * refresh_geo_jobs(): enfileira jobs geo com a chave do vault, a custo de
--     API paga da Lalamove.
-- As outras 4 (limpar_web_vitals_antigas, limpar_webhook_events_antigos,
-- web_vitals_resumo sem papel exigido para anon, check_login_lockout_v2) ou
-- apagam dado de retencao ou expoem agregado interno sem sessao.
--
-- Causa raiz, duas camadas:
--   a) o default privilegios do Supabase (owner `postgres`, schema public) entrega
--      EXECUTE direto a `anon`, `authenticated` e `service_role` em toda funcao
--      nova -- `REVOKE ALL ... FROM PUBLIC` nao remove esse grant direto (medido em
--      producao: `proacl` com `anon=X/postgres` mesmo depois do REVOKE de PUBLIC);
--   b) DROP+CREATE (20261208130000) e CREATE de funcao nova recriam o ACL default,
--      desfazendo o revoke que a 20261126150000 tinha feito.
--
--   - 20261208130000  DROP/CREATE refresh_geo_jobs
--   - 20261219093000  cria web_vitals_resumo e limpar_web_vitals_antigas
--   - 20261220090000  cria limpar_webhook_events_antigos
--   - 20261222091000  cria lgpd_esquecer_telefone
--   - 20261227100100  cria listar_operadores_mensagem
--   - 20261221104000  cria enfileirar_atividade_bitrix24 (trigger interno)
--
-- Ficam com anon DE PROPOSITO (chamadas pelo login antes de haver sessao):
-- check_login_lockout_v2 e record_failed_login_v2.
-- Ficam com anon DE PROPOSITO (RPC autenticada, ja tem checagem de papel
-- interna e precisa estar viva para o painel quando nao ha JWT em dev):
-- listar_operadores_mensagem e web_vitals_resumo -> mantidas para authenticated.
--
-- Reversao:
--   GRANT EXECUTE ON FUNCTION ... TO anon;  (uma por funcao abaixo)

-- Correcao:
--   1. revoga anon das SECURITY DEFINER que ja existem (allowlist: as de login);
--   2. fecha authenticated nas internas de cron/trigger (so service_role) e
--      garante authenticated+service_role nas duas chamadas pelo front;
--   3. fixa o search_path de `current_aal2` (outro achado do mesmo advisor);
--   4. o futuro fica protegido pelo lint de migration -- default privilegios NAO
--      remove o EXECUTE implicito de PUBLIC, entao o lint e a unica barreira.

-- 1. Funcoes internas: nem cliente anonimo, nem usuario logado.
REVOKE ALL ON FUNCTION public.lgpd_esquecer_telefone(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refresh_geo_jobs() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.limpar_web_vitals_antigas() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.limpar_webhook_events_antigos() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enfileirar_atividade_bitrix24() FROM PUBLIC, anon, authenticated;

-- 2. Funcoes chamadas pela API pelo front (ja exigem papel interno): so anon sai.
REVOKE EXECUTE ON FUNCTION public.listar_operadores_mensagem(uuid[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.web_vitals_resumo(integer) FROM PUBLIC, anon;

-- 3. O que precisa continuar chamavel recebe o grant explicito.
GRANT EXECUTE ON FUNCTION public.lgpd_esquecer_telefone(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.refresh_geo_jobs() TO service_role;
GRANT EXECUTE ON FUNCTION public.limpar_web_vitals_antigas() TO service_role;
GRANT EXECUTE ON FUNCTION public.limpar_webhook_events_antigos() TO service_role;
GRANT EXECUTE ON FUNCTION public.listar_operadores_mensagem(uuid[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.web_vitals_resumo(integer) TO authenticated, service_role;
-- enfileirar_atividade_bitrix24 so roda como trigger (owner postgres); o trigger
-- continua disparando porque o disparo nao depende do grant do usuario chamador.
GRANT EXECUTE ON FUNCTION public.enfileirar_atividade_bitrix24() TO service_role;

-- Por que nao `ALTER DEFAULT PRIVILEGES` para o futuro: medido em Postgres 15,
-- funcao nova nasce com `proacl` NULL (que ja significa EXECUTE implicito do
-- PUBLIC) mesmo depois de revogar EXECUTE de PUBLIC no default privilegios. A
-- protecao do futuro e o lint `scripts/ci/check-migrations-least-privilege.mjs`,
-- que reprova migration nova com SECURITY DEFINER sem o REVOKE de anon/PUBLIC.

-- 5. Outro achado do mesmo advisor: `current_aal2` nasceu sem search_path fixo
-- (`function_search_path_mutable`). Ela so chama `auth.jwt()`, ja qualificado.
ALTER FUNCTION public.current_aal2() SET search_path = pg_catalog, pg_temp;

-- 6. Falha alto se qualquer uma continuar exposta -- a migration inteira reverte.
DO $$
DECLARE
  v_expostas text[];
BEGIN
  SELECT array_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')')
    INTO v_expostas
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.prosecdef
     AND p.proname IN (
       'lgpd_esquecer_telefone', 'refresh_geo_jobs', 'limpar_web_vitals_antigas',
       'limpar_webhook_events_antigos', 'enfileirar_atividade_bitrix24',
       'listar_operadores_mensagem', 'web_vitals_resumo'
     )
     AND has_function_privilege('anon', p.oid, 'EXECUTE');

  IF v_expostas IS NOT NULL THEN
    RAISE EXCEPTION 'anon ainda executa: %', array_to_string(v_expostas, ', ');
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.listar_operadores_mensagem(uuid[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated perdeu execute em listar_operadores_mensagem';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.web_vitals_resumo(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated perdeu execute em web_vitals_resumo';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.refresh_geo_jobs()', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role perdeu execute em refresh_geo_jobs';
  END IF;
END;
$$;

COMMENT ON FUNCTION public.lgpd_esquecer_telefone(text) IS
  'Etapa 142: apaga telefone e texto das mensagens do titular e mantem o opt-out. Somente service_role.';
