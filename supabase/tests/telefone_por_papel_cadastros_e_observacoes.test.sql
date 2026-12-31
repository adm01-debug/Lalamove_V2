-- Telefone por papel, parte 1 (20270110020000): a prova por papel nos cadastros externos e nas observacoes.
--
-- Para cada papel, tres perguntas:
--   1. o telefone sai da TABELA `ext_contatos`?      (tem de ser negado)
--   2. o telefone sai da VISAO `vw_cadastros_externos`? (inteiro so para admin e gerente com segundo fator;
--      os outros recebem ***RESTRITO***, e os dados da empresa continuam visiveis)
--   3. na visao dos pedidos, o numero digitado na observacao interna sai mascarado abaixo de gerente?
--
-- O papel e o segundo fator vem de verdade: `SET LOCAL ROLE authenticated`, `request.jwt.claims` com o id de um
-- usuario de `user_roles` e com `aal`. Roda no banco de ensaio, depois das migrations.
\set ON_ERROR_STOP on

-- Usuarios de teste, um por papel, com e sem segundo fator.
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-00000b000001', 'admin'),
  ('00000000-0000-0000-0000-00000b000002', 'manager'),
  ('00000000-0000-0000-0000-00000b000003', 'operator'),
  ('00000000-0000-0000-0000-00000b000004', 'viewer')
ON CONFLICT DO NOTHING;

-- Fixture: service_role escreve, porque a escrita com papel nao e o assunto aqui.
SET ROLE service_role;
INSERT INTO public.ext_empresas (id, nome, nome_fantasia, is_customer)
VALUES ('00000000-0000-0000-0000-00000000e001', 'Empresa Teste', 'Empresa Teste', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.ext_contatos (id, empresa_id, nome, telefone, whatsapp)
VALUES ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000e001', 'Contato Teste', '+5541900001234', '+5541900001234')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lalamove_orders (id, lalamove_id, status, internal_notes)
VALUES ('00000000-0000-0000-0000-00000000b001', 'TESTE-OBSERVACAO-1', 'PENDING', 'Falar com a portaria 41900001234 antes de subir')
ON CONFLICT (id) DO NOTHING;
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 1. Catalogo: nada de telefone legivel pela tabela
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  par record;
BEGIN
  FOR par IN SELECT * FROM (VALUES
      ('ext_contatos', 'telefone'),
      ('ext_contatos', 'whatsapp')
    ) AS t(tabela, coluna)
  LOOP
    IF has_column_privilege('authenticated', 'public.' || par.tabela, par.coluna, 'SELECT') THEN
      RAISE EXCEPTION 'authenticated consegue ler %.% direto na tabela', par.tabela, par.coluna;
    END IF;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- 2. A visao, papel por papel
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  caso record;
  telefone text;
  empresas bigint;
  mascarado constant text := '***RESTRITO***';
BEGIN
  FOR caso IN SELECT * FROM (VALUES
      ('00000000-0000-0000-0000-00000b000001'::uuid, 'admin',    'aal2', false),
      ('00000000-0000-0000-0000-00000b000001'::uuid, 'admin',    'aal1', true),
      ('00000000-0000-0000-0000-00000b000002'::uuid, 'manager',  'aal2', false),
      ('00000000-0000-0000-0000-00000b000002'::uuid, 'manager',  'aal1', true),
      ('00000000-0000-0000-0000-00000b000003'::uuid, 'operator', 'aal2', true),
      ('00000000-0000-0000-0000-00000b000004'::uuid, 'viewer',   'aal2', true)
    ) AS t(uid, papel, nivel, espera_mascara)
  LOOP
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', caso.uid::text, 'role', 'authenticated', 'aal', caso.nivel)::text, true);
    PERFORM set_config('request.jwt.claim.sub', caso.uid::text, true);

    SELECT count(*) INTO empresas FROM public.vw_cadastros_externos;

    SELECT c.phone INTO telefone
    FROM public.vw_cadastros_externos c
    WHERE c.id = '00000000-0000-0000-0000-00000000e001';

    RESET ROLE;

    IF empresas = 0 THEN
      RAISE EXCEPTION 'vw_cadastros_externos devolveu 0 linhas para % em %', caso.papel, caso.nivel;
    END IF;

    IF caso.espera_mascara THEN
      IF telefone IS DISTINCT FROM mascarado THEN
        RAISE EXCEPTION 'vw_cadastros_externos: % em % devia ver %, viu %', caso.papel, caso.nivel, mascarado, coalesce(telefone, 'NULL');
      END IF;
    ELSE
      IF telefone IS DISTINCT FROM '+5541900001234' THEN
        RAISE EXCEPTION 'vw_cadastros_externos: % em % devia ver o telefone inteiro, viu %', caso.papel, caso.nivel, coalesce(telefone, 'NULL');
      END IF;
    END IF;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- 3. Observacao digitada: mascarada abaixo de gerente com segundo fator
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  caso record;
  texto text;
BEGIN
  FOR caso IN SELECT * FROM (VALUES
      ('00000000-0000-0000-0000-00000b000001'::uuid, 'admin',    'aal2', false),
      ('00000000-0000-0000-0000-00000b000002'::uuid, 'manager',  'aal2', false),
      ('00000000-0000-0000-0000-00000b000003'::uuid, 'operator', 'aal2', true),
      ('00000000-0000-0000-0000-00000b000004'::uuid, 'viewer',   'aal2', true)
    ) AS t(uid, papel, nivel, espera_mascara)
  LOOP
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', caso.uid::text, 'role', 'authenticated', 'aal', caso.nivel)::text, true);
    PERFORM set_config('request.jwt.claim.sub', caso.uid::text, true);

    SELECT o.internal_notes INTO texto
    FROM public.orders_operator_view o
    WHERE o.id = '00000000-0000-0000-0000-00000000b001';

    RESET ROLE;

    IF texto IS NULL THEN
      RAISE EXCEPTION 'orders_operator_view nao devolveu a observacao interna para %', caso.papel;
    END IF;

    IF caso.espera_mascara THEN
      IF texto LIKE '%41900001234%' THEN
        RAISE EXCEPTION 'orders_operator_view: % le o telefone cru na observacao', caso.papel;
      END IF;
    ELSE
      IF texto NOT LIKE '%41900001234%' THEN
        RAISE EXCEPTION 'orders_operator_view: % devia ler a observacao inteira, leu %', caso.papel, texto;
      END IF;
    END IF;
  END LOOP;
END
$$;

SELECT 'telefone_por_papel_cadastros_e_observacoes: OK' AS resultado;