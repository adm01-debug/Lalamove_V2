-- Volta da 20270110008500. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Repoe as regras de leitura e as permissoes como estavam em 27/12/2026.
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
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Cadastros externos: administrador e gerente leem', alvo.tabela);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', alvo.regra, alvo.tabela);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true)', alvo.regra, alvo.tabela);
    EXECUTE format('GRANT ALL ON public.%I TO authenticated', alvo.tabela);
  END LOOP;
END
$$;
GRANT ALL ON public.vw_cadastros_externos, public.vw_colaboradores TO authenticated;
