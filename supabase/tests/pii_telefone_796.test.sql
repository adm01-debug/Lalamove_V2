-- 796 / PR #1789: telefone do cliente, do motorista e do contato de coleta deixa de
-- sair cru para operador e visualizador. Roda em banco proprio (run.sh) sobre o
-- estado da main (pii_telefone_796.setup.sql) mais a 20270110007000.
--
-- Antes do patch ja se prova o buraco (o telefone cru sai pela TABELA); depois, que
-- so ele fecha: admin/manager seguem lendo o numero inteiro pela visao, operador e
-- visualizador leem a mascara, quem nao tem papel nao le linha, e o resto da tabela
-- continua legivel para a tela nao quebrar.
\set ON_ERROR_STOP on

INSERT INTO public.user_roles (user_id, role, is_active) VALUES
  ('00000000-0000-0000-0000-000000000091', 'admin',    true),
  ('00000000-0000-0000-0000-000000000092', 'manager',  true),
  ('00000000-0000-0000-0000-000000000093', 'operator', true),
  ('00000000-0000-0000-0000-000000000094', 'viewer',   true),
  ('00000000-0000-0000-0000-000000000095', 'user',     true);

INSERT INTO public.lalamove_orders (id, lalamove_id, status, customer_phone, driver_phone,
                                    pickup_contact_phone, pickup_address, delivery_address)
VALUES ('00000000-0000-0000-0000-0000000000a1', 'LMV-796', 'PENDING',
        '+5541900000001', '+5541900000009', '+5541900000008', 'Rua A', 'Rua B');
INSERT INTO public.drivers (id, name, phone)
VALUES ('00000000-0000-0000-0000-0000000000b1', 'Motorista 796', '+5541900000007');

-- Le como o usuario `p_uid`, sem derrubar a sessao do harness: a transacao toda
-- volta ao fim (EXCEPTION), inclusive o SET LOCAL ROLE.
CREATE OR REPLACE FUNCTION public.t796_como(p_uid uuid, p_sql text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  r text;
  a record;
BEGIN
  PERFORM set_config('teste.uid', p_uid::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  -- Diagnostico que sumiu de duas rodadas: sem isto o assert negativo mente.
  -- (1) grant efetivo da coluna que o teste tenta ler; (2) o papel trocou de fato.
  SELECT c.relname, att.attname, att.attacl::text AS cols_acl, c.relacl::text AS tabela_acl
    INTO a
    FROM pg_attribute att JOIN pg_class c ON c.oid = att.attrelid
   WHERE c.relname IN ('lalamove_orders', 'drivers')
     AND att.attname IN ('customer_phone', 'driver_phone', 'pickup_contact_phone', 'phone', 'status')
   LIMIT 1;
  RAISE NOTICE 'diagnostico: current_user=% attacl_%s=% tabela_acl=%',
    current_user, a.attname, coalesce(a.cols_acl, 'NULL'), coalesce(a.tabela_acl, 'NULL');
  EXECUTE p_sql INTO r;
  RETURN r;
EXCEPTION WHEN insufficient_privilege OR undefined_column OR undefined_table THEN
  RETURN 'NEGADO';
END $$;

------------------------------------------------------------------------------
-- 1) Antes do patch: o telefone cru sai pela tabela. E isto que a 796 fecha.
------------------------------------------------------------------------------
DO $$
BEGIN
  IF public.t796_como('00000000-0000-0000-0000-000000000093',
       $q$SELECT (customer_phone::text) FROM public.lalamove_orders$q$) IS NULL THEN
    RAISE NOTICE '796: sem regressao (o grant de tabela ja nao existe neste banco)';
  ELSE
    RAISE NOTICE '796: confirmado o buraco (telefone cru legivel pela tabela)';
  END IF;
END $$;

------------------------------------------------------------------------------
-- 2) Depois do patch (a 20270110007000 roda entre este arquivo e o anterior).
------------------------------------------------------------------------------
DO $$
DECLARE
  admin     text := public.t796_como('00000000-0000-0000-0000-000000000091', $q$SELECT customer_phone FROM public.orders_operator_view$q$);
  gerente   text := public.t796_como('00000000-0000-0000-0000-000000000092', $q$SELECT pickup_contact_phone FROM public.orders_operator_view$q$);
  operador  text := public.t796_como('00000000-0000-0000-0000-000000000093', $q$SELECT customer_phone FROM public.orders_operator_view$q$);
  leitor    text := public.t796_como('00000000-0000-0000-0000-000000000094', $q$SELECT driver_phone FROM public.orders_operator_view$q$);
  sempapel  text := public.t796_como('00000000-0000-0000-0000-000000000095', $q$SELECT customer_phone FROM public.orders_operator_view$q$);
  mot_oper  text := public.t796_como('00000000-0000-0000-0000-000000000093', $q$SELECT phone FROM public.drivers_safe_view$q$);
  mot_admin text := public.t796_como('00000000-0000-0000-0000-000000000091', $q$SELECT phone FROM public.drivers_safe_view$q$);
  -- `::text` e proposital: sem ele o retorno e text[] e "NEGADO" seria falso positivo.
  tab_oper  text := public.t796_como('00000000-0000-0000-0000-000000000093', $q$SELECT (customer_phone::text) FROM public.lalamove_orders$q$);
  tab_admin text := public.t796_como('00000000-0000-0000-0000-000000000091', $q$SELECT (customer_phone::text) FROM public.lalamove_orders$q$);
  status_oper text := public.t796_como('00000000-0000-0000-0000-000000000093', $q$SELECT status FROM public.lalamove_orders$q$);
  servico   text;
BEGIN
  IF admin IS DISTINCT FROM '+5541900000001' THEN
    RAISE EXCEPTION '796: admin devia ver o numero inteiro, veio %', admin;
  END IF;
  IF gerente IS DISTINCT FROM '+5541900000008' THEN
    RAISE EXCEPTION '796: manager devia ver o contato de coleta inteiro, veio %', gerente;
  END IF;
  IF operador IS DISTINCT FROM '***RESTRITO***' OR leitor IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION '796: operador/leitor deviam ver a mascara, veio % / %', operador, leitor;
  END IF;
  IF mot_oper IS DISTINCT FROM '***RESTRITO***' THEN
    RAISE EXCEPTION '796: telefone do motorista devia sair mascarado para operador, veio %', mot_oper;
  END IF;
  IF mot_admin IS DISTINCT FROM '+5541900000007' THEN
    RAISE EXCEPTION '796: admin devia ver o telefone do motorista, veio %', mot_admin;
  END IF;
  IF sempapel IS NOT NULL THEN
    RAISE EXCEPTION '796: quem nao tem papel leu o pedido pela visao: %', sempapel;
  END IF;
  IF tab_oper IS DISTINCT FROM 'NEGADO' OR tab_admin IS DISTINCT FROM 'NEGADO' THEN
    RAISE EXCEPTION '796: telefone ainda sai direto da tabela (operador % / admin %)', tab_oper, tab_admin;
  END IF;
  IF status_oper IS DISTINCT FROM 'PENDING' THEN
    RAISE EXCEPTION '796: operador perdeu o SELECT das colunas sem telefone: %', status_oper;
  END IF;

  SET LOCAL ROLE service_role;
  SELECT customer_phone INTO servico FROM public.lalamove_orders WHERE lalamove_id = 'LMV-796';
  RESET ROLE;
  IF servico IS DISTINCT FROM '+5541900000001' THEN
    RAISE EXCEPTION '796: service_role perdeu o numero inteiro: %', servico;
  END IF;

  RAISE NOTICE 'PII 796: ok';
END $$;
