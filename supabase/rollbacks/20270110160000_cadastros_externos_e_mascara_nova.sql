-- Volta da 20270110160000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- So para emergencia, com decisao do dono: devolve a leitura dos cadastros externos como estava
-- antes da migration e a mascara antiga (a da 20270110009000). Nao mexe nas visoes, que sao da
-- 20270110017000. Rodar esta volta antes da volta da 17000.

DO $$
DECLARE
  alvo record;
BEGIN
  FOR alvo IN SELECT * FROM (VALUES
    ('ext_empresas',        'Cadastros externos: leitura autenticada'),
    ('ext_contatos',        'Contatos externos: leitura autenticada'),
    ('ext_fornecedores',    'Fornecedores externos: leitura autenticada'),
    ('ext_transportadoras', 'Transportadoras externas: leitura autenticada'),
    ('ext_colaboradores',   'Colaboradores externos: leitura autenticada'),
    ('ext_cargos',          'Cargos externos: leitura autenticada'),
    ('ext_departamentos',   'Departamentos externos: leitura autenticada')
  ) AS t(tabela, regra) LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', alvo.regra, alvo.tabela);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', alvo.tabela);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', alvo.tabela);
  END LOOP;
END
$$;
GRANT SELECT ON public.vw_cadastros_externos, public.vw_colaboradores TO authenticated;

-- Devolve a expressao antiga (a 20270110009000): so o celular com DDD.

CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<![[:alnum:]-])(?:(?:\+?55[\s.-]?)?\(?[1-9]\d\)?[\s.-]?)?(9\d{4}|[2-9]\d{3})[\s.-]?(\d{4})(?![[:alnum:]-])',
           '***RESTRITO***', 'g');
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;
