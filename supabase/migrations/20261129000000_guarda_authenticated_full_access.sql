-- Etapa 055 (B-001) — o bloco DO de 20260828000003 é legado inerte.
--
-- `20260828000003_comprehensive_rls_fix.sql:46-74` declara `table_name` como
-- variável e compara com a coluna `table_name` de `information_schema.tables`.
-- Com o `plpgsql.variable_conflict` padrão (`error`) o bloco aborta com
-- "column reference table_name is ambiguous" — provado em Postgres 15:
--   ERROR: column reference "table_name" is ambiguous
--   CONTEXT: PL/pgSQL function inline_code_block line 8 at IF
-- Com `use_variable` ele rodaria e abriria `FOR ALL TO authenticated
-- USING (true)` em webhook_events, audit_log, auth_logs, job_queue,
-- risk_rules e feature_flags.
--
-- O arquivo NÃO deve ser consertado para passar a rodar: ele também concede
-- 'admin' a todo usuário (`:17-27`). A tarefa desta migration é só garantir
-- que as policies de acesso total continuem inexistentes — inclusive se
-- alguém algum dia rodar aquele bloco com `use_variable`.
--
-- O DROP é dirigido por `pg_policies`, como o plano manda: 6 dos 13 nomes da
-- lista original não existem em nenhuma migration.

DO $$
DECLARE
  r record;
  removidas int := 0;
BEGIN
  FOR r IN
    SELECT policyname, tablename
      FROM pg_policies
     WHERE schemaname = 'public'
       AND policyname LIKE 'Authenticated full access%'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
    removidas := removidas + 1;
    RAISE NOTICE 'removida policy % em public.%', r.policyname, r.tablename;
  END LOOP;
  RAISE NOTICE 'guarda_authenticated_full_access: % policy(ies) removida(s)', removidas;
END $$;

COMMENT ON TABLE public.webhook_events IS
  'Sem policy "Authenticated full access": acesso por papel vem de 20251231115949. Ver 20261129000000 (etapa 055).';
