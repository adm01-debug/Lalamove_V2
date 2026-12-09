-- Etapa 1 do bloco de seguranca do PLANO_FRONTEND_190_ETAPAS: o lockout de
-- login precisa valer contra quem chama a API direto, sem passar pelo front.
--
-- Dois furos fechados aqui:
--
-- 1. `clear_login_attempts` estava com EXECUTE para `authenticated`. O app
--    limpa o log logo depois de um login bem-sucedido, entao a sessao usada
--    na hora da limpeza e a de quem ja entrou. Qualquer usuario logado podia
--    zerar o proprio historico de falhas e escapar do bloqueio. A limpeza
--    passou a ser exclusiva do servidor (edge `login-guard`, service_role).
--
-- 2. `check_login_lockout_v2(p_email, p_ip_address)` aceitava o IP vindo de
--    quem chamava. Chamando com o IP de outra pessoa, o atacante podia (a)
--    testar se aquela rede esta bloqueada, (b) derrubar o limite de 20
--    tentativas por hora de um IP alheio e (c) registrar as proprias falhas
--    contra o IP da vitima. A nova sobrecarga nao recebe IP: le do PostgREST,
--    que sobrescreve `x-forwarded-for` com o IP real da conexao.
--
-- A versao sem IP so substitui a antiga quando o header esta disponivel
-- (`current_setting('request.headers')`), para nao quebrar chamada feita de
-- dentro do banco. Fora desse contexto a antiga responde como antes.

-- 1. Sessao de usuario nao zera mais o historico de falhas.
REVOKE EXECUTE ON FUNCTION public.clear_login_attempts(text) FROM authenticated, anon;

-- 2. IP deixa de ser parametro.
CREATE OR REPLACE FUNCTION public.check_login_lockout_v2()
RETURNS TABLE(is_locked boolean, remaining_seconds integer, attempt_count integer, is_ip_blocked boolean, block_reason text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_ip inet;
BEGIN
  v_ip := public.login_attempt_ip_from_headers();
  RETURN QUERY SELECT * FROM public.check_login_lockout_v2(NULL::text, v_ip);
END;
$fn$;

-- Le o IP real da requisicao. `current_setting(..., true)` devolve NULL fora
-- de uma chamada HTTP, e ai a variante antiga segue valendo.
CREATE OR REPLACE FUNCTION public.login_attempt_ip_from_headers()
RETURNS inet
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_raw text;
  v_first text;
BEGIN
  v_raw := current_setting('request.headers', true);
  IF v_raw IS NULL THEN
    RETURN NULL;
  END IF;

  v_first := split_part(
    coalesce((v_raw::jsonb ->> 'x-forwarded-for'), ''),
    ',',
    1
  );
  v_first := btrim(v_first);

  IF v_first = '' THEN
    v_first := btrim(coalesce(v_raw::jsonb ->> 'cf-connecting-ip', ''));
  END IF;
  IF v_first = '' THEN
    v_first := btrim(coalesce(v_raw::jsonb ->> 'x-real-ip', ''));
  END IF;

  -- Entrada suja vira "IP desconhecido" em vez de erro: lockout por e-mail
  -- continua funcionando mesmo se o cabecalho vier estranho.
  BEGIN
    RETURN NULLIF(v_first, '')::inet;
  EXCEPTION WHEN others THEN
    RETURN NULL;
  END;
END;
$fn$;

REVOKE EXECUTE ON FUNCTION public.login_attempt_ip_from_headers() FROM PUBLIC, anon, authenticated;

-- Sobrecarga de zero argumento: chamada com um argumento continua indo para a
-- versao antiga, entao `p_user_agent` e o resto do contrato nao mudam.
REVOKE EXECUTE ON FUNCTION public.check_login_lockout_v2() FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.check_login_lockout_v2() TO anon, authenticated, service_role;
