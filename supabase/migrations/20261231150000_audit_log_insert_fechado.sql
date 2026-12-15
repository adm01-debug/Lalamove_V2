-- ============================================================================
-- QA-017: fecha o INSERT de `authenticated` em `public.audit_log`.
--
-- Estado anterior (migration 20261126190000): a policy `audit_log_insert`
-- aceitava qualquer usuario logado gravar uma linha em nome de si mesmo
-- (`WITH CHECK (user_id = auth.uid())`). Trilha de auditoria que o auditado
-- escreve nao serve como prova: um `operator` podia registrar "aprovei X",
-- "alterei a chave Y" sem que nada tivesse acontecido.
--
-- Quem escreve de verdade (conferido por grep em `src/`, `supabase/functions/`
-- e nas migrations):
--   * `public.geo_audit_config` — trigger SECURITY DEFINER (owner postgres);
--   * `public.create_audit_log` — RPC SECURITY DEFINER, service_role-only desde
--     a 20261126150000;
--   * edge `geo-admin` (`geo-admin/index.ts:126`) — roda com service_role.
--
-- Todos os tres escrevem como owner `postgres`/`service_role`, que ignoram RLS:
-- remover a policy nao quebra nenhum produtor e nao quebra tela, porque nenhum
-- arquivo de `src/` escreve nessa tabela.
--
-- Idempotente: pode rodar mais de uma vez.
-- ============================================================================
BEGIN;

DROP POLICY IF EXISTS "audit_log_insert" ON public.audit_log;

-- Verificacao: falha alto (e reverte) se sobrou caminho de INSERT para
-- `authenticated`/`anon`/`public` — inclusive por policy criada em paralelo.
DO $$
DECLARE
  v_pol text;
BEGIN
  SELECT string_agg(policyname, ', ') INTO v_pol
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'audit_log'
     AND cmd = 'INSERT'
     AND roles::text[] && array['public', 'anon', 'authenticated'];
  IF v_pol IS NOT NULL THEN
    RAISE EXCEPTION 'policy de INSERT aberta sobrou em audit_log: %', v_pol;
  END IF;
END $$;

COMMIT;
