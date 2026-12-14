-- FE-005: o lockout de login passa a valer contra quem chama a API direto.
--
-- A `20261219092000_login_lockout_sem_sessao.sql` fechou a sessao (`clear`
-- virou service_role) e tirou o IP do parametro. Faltava o principal: qualquer
-- um com a `anon key` chamava `record_failed_login_v2` direto pelo PostgREST,
-- sem passar pela edge `login-guard`, e podia bloquear a conta de outra pessoa
-- (3 falhas = lockout de 1 minuto, escalando ate 2 horas) ou forjar "atividade
-- suspeita" contra o IP que quisesse. O bloqueio decidido pelo navegador nunca
-- foi bloqueio.
--
-- Regra nova: `anon` e `authenticated` nao executam mais a RPC de escrita. Ela
-- fica com `service_role`, que e o que a edge `login-guard` usa (IP lido do
-- `x-forwarded-for`, valor do corpo ignorado). A leitura
-- (`check_login_lockout_v2`) continua aberta porque nao escreve nada e o front
-- usa o resultado apenas para desabilitar o botao de entrar.
--
-- O fallback do hook `useLoginLockout` (quando a edge nao esta publicada) perde
-- o registro da falha: ele ja tratava erro devolvendo `isLocked=false`, entao o
-- comportamento em falha continua o mesmo de antes — o lockout por e-mail so
-- volta a contar quando a edge estiver no ar.

BEGIN;

-- 1. Escrita do historico de falhas sai do alcance do navegador.
REVOKE EXECUTE ON FUNCTION public.record_failed_login_v2(text, inet, text) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.record_failed_login_v2(text, inet, text) TO service_role;

-- 2. `clear_login_attempts` tambem nao pode voltar por heranca de PUBLIC.
REVOKE EXECUTE ON FUNCTION public.clear_login_attempts(text) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.clear_login_attempts(text) TO service_role;

-- 3. Verificacao: nenhum papel de navegador sobra com escrita do lockout.
DO $verifica$
DECLARE
  v_aberto text;
BEGIN
  SELECT string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ', ')
    INTO v_aberto
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname IN ('record_failed_login_v2', 'clear_login_attempts')
     AND (has_function_privilege('anon', p.oid, 'EXECUTE')
       OR has_function_privilege('authenticated', p.oid, 'EXECUTE'));

  IF v_aberto IS NOT NULL THEN
    RAISE EXCEPTION 'FE-005: papel de navegador ainda executa %', v_aberto;
  END IF;
END;
$verifica$;

COMMIT;