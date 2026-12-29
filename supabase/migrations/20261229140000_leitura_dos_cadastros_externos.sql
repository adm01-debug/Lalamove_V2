-- Cadastros externos (`ext_*`): a leitura direta segue a mesma regra da funcao
-- `external-companies` e da tela `/external-data`: administrador ou gerente, com
-- segundo fator. As telas leem pela funcao, que usa chave de servico e nao muda.
-- As visoes `vw_cadastros_externos` e `vw_colaboradores` seguem a regra das tabelas.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/, mesmo nome.

DO $$
DECLARE
  tabela text;
  antiga record;
  regra constant text := 'Cadastros externos: administrador e gerente leem';
BEGIN
  FOREACH tabela IN ARRAY ARRAY[
    'ext_empresas', 'ext_contatos', 'ext_fornecedores', 'ext_transportadoras',
    'ext_colaboradores', 'ext_cargos', 'ext_departamentos'
  ] LOOP
    FOR antiga IN
      SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tabela
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', antiga.policyname, tabela);
    END LOOP;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tabela);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ('
      || '(SELECT public.current_aal2()) AND ('
      || 'public.has_role((SELECT auth.uid()), ''admin''::public.app_role) OR '
      || 'public.has_role((SELECT auth.uid()), ''manager''::public.app_role)))',
      regra, tabela);

    -- Quem grava e so a sincronizacao, com chave de servico.
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', tabela);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', tabela);

    -- Confere na mesma transacao: qualquer sobra desfaz tudo.
    IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = tabela) <> 1
       OR has_table_privilege('authenticated', 'public.' || tabela, 'INSERT, UPDATE, DELETE, TRUNCATE')
       OR has_table_privilege('anon', 'public.' || tabela, 'SELECT') THEN
      RAISE EXCEPTION '%: regra de leitura fora do esperado', tabela;
    END IF;
    IF NOT (has_table_privilege('service_role', 'public.' || tabela, 'SELECT')
            AND has_table_privilege('service_role', 'public.' || tabela, 'INSERT')
            AND has_table_privilege('service_role', 'public.' || tabela, 'UPDATE')) THEN
      RAISE EXCEPTION '%: a sincronizacao perdeu acesso', tabela;
    END IF;
  END LOOP;
END
$$;

REVOKE ALL ON public.vw_cadastros_externos, public.vw_colaboradores FROM anon, authenticated;
GRANT SELECT ON public.vw_cadastros_externos, public.vw_colaboradores TO authenticated;
