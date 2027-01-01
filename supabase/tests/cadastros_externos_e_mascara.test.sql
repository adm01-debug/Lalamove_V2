-- Mascara nova de telefone e cadastros externos por papel (20270110160000).
\set ON_ERROR_STOP on
-- Fixture como dono.
INSERT INTO public.ext_empresas (id, nome) VALUES ('00000000-0000-0000-0000-00000b000001', 'Empresa Externa')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-00000c000001', 'admin'),
  ('00000000-0000-0000-0000-00000c000002', 'operator')
ON CONFLICT DO NOTHING;

DO $$
DECLARE
  caso record;
  n integer;
  esperado integer;
BEGIN
  -- 1. A mascara pelos formatos que o operador ve na observacao.
  FOR caso IN SELECT * FROM (VALUES
      ('(11) 98765-4321',  '***RESTRITO***'),
      ('11 98765-4321',    '***RESTRITO***'),
      ('98765-4321',       '***RESTRITO***'),
      ('3456-7890',        '***RESTRITO***'),
      ('011 98765-4321',   '011 ***RESTRITO***'),
      ('+5511987654321',   '***RESTRITO***'),
      ('Portaria: (11) 3456-7890', 'Portaria: ***RESTRITO***'),
      ('sem numero aqui',  'sem numero aqui'),
      ('OS1234',           'OS1234')
    ) AS t(entrada, esperado) LOOP
    IF public.mascarar_telefones(caso.entrada) IS DISTINCT FROM caso.esperado THEN
      RAISE EXCEPTION 'mascara: "%" virou "%", esperado "%"', caso.entrada, public.mascarar_telefones(caso.entrada), caso.esperado;
    END IF;
  END LOOP;

  IF has_function_privilege('anon', 'public.mascarar_telefones(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon executa a mascara';
  END IF;

  -- 2. Cadastros externos: admin com 2FA le; operador nao; anon nao.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000c000001","aal":"aal2"}', true);
  SELECT count(*) INTO n FROM public.ext_empresas;
  IF n < 1 THEN RAISE EXCEPTION 'admin com 2FA nao le ext_empresas (% linhas)', n; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000c000002","aal":"aal2"}', true);
  SELECT count(*) INTO n FROM public.ext_empresas;
  IF n <> 0 THEN RAISE EXCEPTION 'operador leu ext_empresas (% linhas)', n; END IF;

  -- admin sem segundo fator tambem nao le
  PERFORM set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000c000001","aal":"aal1"}', true);
  SELECT count(*) INTO n FROM public.ext_empresas;
  IF n <> 0 THEN RAISE EXCEPTION 'admin sem 2FA leu ext_empresas (% linhas)', n; END IF;
  RESET ROLE;

  -- anon: sem direito de leitura na tabela
  IF has_table_privilege('anon', 'public.ext_empresas', 'SELECT') THEN
    RAISE EXCEPTION 'anon tem SELECT em ext_empresas';
  END IF;
  -- a sincronizacao (service_role) continua podendo gravar
  IF NOT has_table_privilege('service_role', 'public.ext_empresas', 'INSERT, UPDATE, SELECT') THEN
    RAISE EXCEPTION 'service_role perdeu a escrita da sincronizacao';
  END IF;
  -- cadastro externo nao ganhou caminho de escrita para pessoa logada
  IF has_table_privilege('authenticated', 'public.ext_empresas', 'INSERT, UPDATE, DELETE') THEN
    RAISE EXCEPTION 'authenticated ganhou escrita em ext_empresas';
  END IF;

  RAISE NOTICE 'OK: mascara nova, ext_* por papel com 2FA, anon fechado, escrita so na sincronizacao';
END
$$;