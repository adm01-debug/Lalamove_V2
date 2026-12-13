-- =============================================================================
-- cache_status deixa de ser SECURITY DEFINER (advisor ERROR security_definer_view)
--
-- `public.cache_status` era uma view common com o privilégio do owner (`postgres`),
-- entao ignorava a RLS de `cache_refresh_log`, cuja policy restringe leitura a
-- `has_role(auth.uid(), 'admin')` ("Admins read cache refresh log").
-- Efeito: qualquer `authenticated` (operador, motorista) lia nome de view de cache,
-- contagem de linhas e idade do refresh — metadados internos fora do perfil.
--
-- Correcao: a view passa a rodar com os privilegios de quem consulta.
-- `cache_view_count(text)` continua SECURITY DEFINER (whitelist de 3 nomes + %I),
-- mas precisa de EXECUTE para `authenticated`, senao a view quebra para quem tem
-- acesso legitimo (admin/manager no painel /cache-monitoring).
-- =============================================================================

ALTER VIEW public.cache_status SET (security_invoker = true);

GRANT EXECUTE ON FUNCTION public.cache_view_count(text) TO authenticated;

DO $$
DECLARE
  v_invoker text;
BEGIN
  SELECT array_to_string(reloptions, ',')
    INTO v_invoker
    FROM pg_class
   WHERE oid = 'public.cache_status'::regclass;

  IF coalesce(v_invoker, '') NOT LIKE '%security_invoker=true%' THEN
    RAISE EXCEPTION 'cache_status continua SECURITY DEFINER (reloptions=%)', coalesce(v_invoker, 'null');
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.cache_view_count(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated sem EXECUTE em cache_view_count — cache_status quebraria';
  END IF;
END $$;
-- -----------------------------------------------------------------------------
-- Coerencia com a UI: `/cache-monitoring` exige `manager` (src/App.tsx:173), mas a
-- policy de `cache_refresh_log` so liberava `admin`. Com a view rodando como quem
-- consulta, `manager` -- que ja abria a tela -- passaria a ver tudo vazio. A policy
-- passa a valer para admin OU manager; `operator`/`viewer`/motorista continuam sem
-- acesso, que e o objetivo do fechamento.
--
-- Reversao: recriar a policy somente com `has_role(auth.uid(), 'admin')`.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins read cache refresh log" ON public.cache_refresh_log;
CREATE POLICY "Admins e managers leem cache refresh log"
  ON public.cache_refresh_log
  FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  );