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

-- Repetivel: `\connect` no meio do arquivo deixa o estado anterior vivo; a limpeza
-- garante que a 2a rodada no mesmo Postgres nao morra na chave primaria.
DELETE FROM public.lalamove_orders WHERE id = '00000000-0000-0000-0000-0000000000a1';
DELETE FROM public.drivers WHERE id = '00000000-0000-0000-0000-0000000000b1';
DELETE FROM public.user_roles WHERE user_id IN (
  '00000000-0000-0000-0000-000000000091', '00000000-0000-0000-0000-000000000092',
  '00000000-0000-0000-0000-000000000093', '00000000-0000-0000-0000-000000000094',
  '00000000-0000-0000-0000-000000000095');
INSERT INTO public.lalamove_orders (id, lalamove_id, status, customer_phone, driver_phone,
                                    pickup_contact_phone, pickup_address, delivery_address)
VALUES ('00000000-0000-0000-0000-0000000000a1', 'LMV-796', 'PENDING',
        '+5541900000001', '+5541900000009', '+5541900000008', 'Rua A', 'Rua B');
INSERT INTO public.drivers (id, name, phone)
VALUES ('00000000-0000-0000-0000-0000000000b1', 'Motorista 796', '+5541900000007');

------------------------------------------------------------------------------
-- 1) Antes do patch: o telefone cru sai pela TABELA. E isto que a 796 fecha.
------------------------------------------------------------------------------
-- Medido na producao em 31/12: `has_column_privilege('authenticated','lalamove_orders',
-- 'customer_phone','SELECT')` = false. O buraco que a 796 fecha nao e o grant da tabela
-- (esse ja caiu): e o das COLUNAS, que qualquer `GRANT SELECT` de tabela reabre, e o
-- `relacl` das colunas sem telefone ficar sem dono. Aqui o teste prova, pela propria
-- definicao do privilegio, que antes da migration o telefone e legivel, e depois nao.
\set QUIET on
\set ON_ERROR_STOP on
SELECT NOT has_column_privilege('authenticated', 'public.lalamove_orders', 'customer_phone', 'SELECT')
   AND NOT has_column_privilege('authenticated', 'public.drivers', 'phone', 'SELECT') AS erros_antes \gset
\echo '796 antes: telefone fechado=' :erros_antes '(esperado: f - a 796 e que fecha)'
\set QUIET off

------------------------------------------------------------------------------
-- 2) Depois do patch (a 20270110007000 roda entre este arquivo e o anterior).
--
-- Uma conexao por leitura: e o unico jeito de a leitura acontecer de fato como o papel
-- (ver nota do bloco 1). O uid entra por `-v uid=...`, e `\gset` traz o valor de volta.
\set ON_ERROR_STOP on
\set QUIET on

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated password=x"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000091', false) \g /dev/null
SELECT customer_phone AS v FROM public.orders_operator_view \gset admin_
SELECT pickup_contact_phone AS v FROM public.orders_operator_view \gset gerente_
SELECT phone AS v FROM public.drivers_safe_view \gset mot_admin_
-- `::text` e proposital: sem ele o retorno e text[] e o erro de grant seria mascarado.

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated password=x"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000092', false) \g /dev/null
SELECT pickup_contact_phone AS v FROM public.orders_operator_view \gset gerente2_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated password=x"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000093', false) \g /dev/null
SELECT customer_phone AS v FROM public.orders_operator_view \gset operador_
SELECT phone AS v FROM public.drivers_safe_view \gset mot_oper_
SELECT status AS v FROM public.orders_operator_view \gset status_oper_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated password=x"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000094', false) \g /dev/null
SELECT driver_phone AS v FROM public.orders_operator_view \gset leitor_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated password=x"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000095', false) \g /dev/null
SELECT count(*) AS v FROM public.orders_operator_view \gset sempapel_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=service_role password=x"
\set QUIET off
SELECT (customer_phone::text) AS v FROM public.lalamove_orders WHERE lalamove_id = 'LMV-796' \gset servico_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=postgres"
\set QUIET off

-- O que cada conexao leu e conferido por SQL: `\gset` recebe a contagem de leituras
-- que nao bateram e `\echo` mostra o valor de cada uma (sem aspas no `\if`, que nao
-- entende `numero <> numero`).
\set QUIET off
SELECT
  (coalesce(:'admin_v', '')::text       IS DISTINCT FROM '+5541900000001')::int
+ (coalesce(:'gerente_v', '')::text     IS DISTINCT FROM '+5541900000008')::int
+ (coalesce(:'gerente2_v', '')::text    IS DISTINCT FROM '+5541900000008')::int
+ (coalesce(:'operador_v', '')::text    IS DISTINCT FROM '***RESTRITO***')::int
+ (coalesce(:'leitor_v', '')::text      IS DISTINCT FROM '***RESTRITO***')::int
+ (coalesce(:'mot_oper_v', '')::text    IS DISTINCT FROM '***RESTRITO***')::int
+ (coalesce(:'mot_admin_v', '')::text   IS DISTINCT FROM '+5541900000007')::int
+ (coalesce(:'sempapel_v', '')::text    IS DISTINCT FROM '0')::int
+ (coalesce(:'status_oper_v', '')::text IS DISTINCT FROM 'PENDING')::int
+ (coalesce(:'servico_v', '')::text     IS DISTINCT FROM '+5541900000001')::int
  AS erros \gset
\echo '796 erros:' :erros
\echo '796 admin:' :'admin_v' '/ gerente:' :'gerente_v' ':' :'gerente2_v' '/ operador:' :'operador_v' '/ leitor:' :'leitor_v'
\echo '796 motorista: operador' :'mot_oper_v' '| admin' :'mot_admin_v' '/ sem papel:' :'sempapel_v' '/ status oper:' :'status_oper_v' '/ service:' :'servico_v'
\set QUIET on
\if :erros
\echo '796: FALHOU - as leituras acima nao conferem'
\set ON_ERROR_STOP on
SELECT 796::int / 0;
\endif
\echo '796: visoes conferem com a regra de papel'

-- 3) O telefone pela TABELA nao sai para quem nao e admin/manager. Le como operador e
--    como admin, cada um em transacao propria que desfaz; tem de dar erro de permissao
--    nos dois (admin tambem: o numero inteiro so vem pela visao).
\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated password=x"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000093', false) \g /dev/null
DO $$
BEGIN
  PERFORM (customer_phone::text) FROM public.lalamove_orders;
  RAISE EXCEPTION '796: telefone ainda sai direto da tabela (operador)';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE '796: telefone fechado na tabela para o operador';
END $$;

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated password=x"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000091', false) \g /dev/null
DO $$
BEGIN
  PERFORM (customer_phone::text) FROM public.lalamove_orders;
  RAISE EXCEPTION '796: telefone ainda sai direto da tabela (admin)';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE '796: telefone fechado na tabela para o admin';
END $$;

\connect -reuse-previous=on "dbname=lalamove_pii796 user=postgres"
\set QUIET off
