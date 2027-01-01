-- 20270110160000: o que resta da 20270110012000 depois de a main aplicar a 20270110017000.
--
--   * Cadastros externos (ext_*) so para administrador e gerente com segundo fator.
--   * Mascara nova de telefone em texto livre: numero com ou sem DDD, com ou sem o zero da
--     operadora, com ou sem o +55, celular e fixo.
--   A parte das visoes (drivers_safe_view, orders_operator_view) saiu: a 20270110017000 ja as
--   deixou decidindo pelo papel com security_invoker = false, e esta migration nao mexe nelas.
--
-- Nenhum dado muda. Rodar de novo da o mesmo resultado.
-- Reversao: supabase/rollbacks/20270110160000_cadastros_externos_e_mascara_nova.sql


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

-- Numero em texto livre, em qualquer formato que a pessoa escreve: com ou sem DDD, com ou sem o zero da
-- operadora, com ou sem o 55, celular (9 digitos) e fixo (8 digitos), com espaco, ponto, hifen ou parenteses.
-- A versao de producao so pegava "(DDD) 9xxxx-xxxx": fixo, celular sem DDD e numero com zero na frente
-- passavam inteiros para o operador. Recria com CREATE OR REPLACE (a funcao ja existe), mantendo assinatura,
-- volatilidade e search_path; a permissao vem logo abaixo.
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<![[:alnum:]-])(?:(?:\+?55[\s.-]{0,3})?\(?(?:0(?:\d{2})?)?[1-9]\d\)?[\s.-]{0,3})?(9[\s.-]?\d{4}|[2-9]\d{3})[\s.-]{0,3}(\d{4})(?![[:alnum:]-])',
           '***RESTRITO***', 'g');
$$;
-- Conferencia obrigatoria: se algum formato conhecido escapar da mascara, a migration para aqui.
DO $$
DECLARE
  v_casos text[] := ARRAY['011987654321','01511987654321','01133334444','+55 011987654321','(11) 98765 - 4321','11 9-8765-4321','11987654321','98765-4321','3333-4444'];
  v_t text;
  v_r text;
BEGIN
  FOREACH v_t IN ARRAY v_casos LOOP
    v_r := public.mascarar_telefones(v_t);
    IF v_r IS DISTINCT FROM '***RESTRITO***' THEN
      RAISE EXCEPTION 'mascarar_telefones nao mascarou o formato % (saiu %)', v_t, v_r;
    END IF;
  END LOOP;
END
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;
