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

------------------------------------------------------------------------------
-- 1) Antes do patch: o telefone cru sai pela tabela. E isto que a 796 fecha.
------------------------------------------------------------------------------
-- `SET LOCAL ROLE` dentro de funcao/`DO` volta ao papel anterior quando o bloco
-- termina (medido: volta `postgres`), entao quem troca o papel e o harness, com
-- `\connect`, e um `psql` por leitura. `\\gset` guarda o valor num variavel do psql,
-- porque a conexao seguinte e outra sessao.
\set QUIET on
\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000093', false) \g /dev/null
\set esperado '+5541900000001'
SELECT (customer_phone::text) AS v FROM public.lalamove_orders \gset
\if :v <> :esperado
\echo '796: nao foi possivel provar o buraco antes do patch (veio' :v)'
\q
\endif
\echo '796: confirmado o buraco (telefone cru legivel pela tabela)'
\set QUIET on
\connect -reuse-previous=on "dbname=lalamove_pii796 user=postgres"
\set QUIET off

------------------------------------------------------------------------------
-- 2) Depois do patch (a 20270110007000 roda entre este arquivo e o anterior).
--
-- Uma conexao por leitura: e o unico jeito de a leitura acontecer de fato como o papel
-- (ver nota do bloco 1). O uid entra por `-v uid=...`, e `\gset` traz o valor de volta.
\set QUIET on
\set ON_ERROR_STOP on

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000091', false) \g /dev/null
SELECT customer_phone AS v FROM public.orders_operator_view \gset admin_
SELECT pickup_contact_phone AS v FROM public.orders_operator_view \gset gerente_
SELECT phone AS v FROM public.drivers_safe_view \gset mot_admin_
-- `::text` e proposital: sem ele o retorno e text[] e o erro de grant seria mascarado.
SELECT (customer_phone::text) AS v FROM public.lalamove_orders \gset tab_admin_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000092', false) \g /dev/null
SELECT pickup_contact_phone AS v FROM public.orders_operator_view \gset gerente2_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000093', false) \g /dev/null
SELECT customer_phone AS v FROM public.orders_operator_view \gset operador_
SELECT phone AS v FROM public.drivers_safe_view \gset mot_oper_
SELECT status AS v FROM public.lalamove_orders \gset status_oper_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000094', false) \g /dev/null
SELECT driver_phone AS v FROM public.orders_operator_view \gset leitor_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000095', false) \g /dev/null
SELECT coalesce(customer_phone, '<nulo>') AS v FROM public.orders_operator_view \gset sempapel_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=service_role"
\set QUIET off
SELECT (customer_phone::text) AS v FROM public.lalamove_orders WHERE lalamove_id = 'LMV-796' \gset servico_

\connect -reuse-previous=on "dbname=lalamove_pii796 user=postgres"
\set QUIET off

-- O que cada conexao leu volta aqui para ser conferido.
-- Uma comparacao por leitura. Dentro de `DO` o `:'x'` nao e interpolado, por isso os
-- asserts sao condicionais do proprio psql: `\if :var <> texto`, sem aspas.
\set mascara ***RESTRITO***
\set nulo <nulo>
\if :admin_v <> +5541900000001
\echo '796: admin devia ver o numero inteiro, veio' :admin_v
\q
\endif
\if :gerente_v <> +5541900000008
\echo '796: manager devia ver o contato de coleta inteiro, veio' :gerente_v
\q
\endif
\if :gerente2_v <> +5541900000008
\echo '796: manager devia ver o contato de coleta inteiro, veio' :gerente2_v
\q
\endif
\if :operador_v <> :mascara
\echo '796: operador devia ver a mascara, veio' :operador_v
\q
\endif
\if :leitor_v <> :mascara
\echo '796: leitor devia ver a mascara, veio' :leitor_v
\q
\endif
\if :mot_oper_v <> :mascara
\echo '796: telefone do motorista devia sair mascarado para operador, veio' :mot_oper_v
\q
\endif
\if :mot_admin_v <> +5541900000007
\echo '796: admin devia ver o telefone do motorista, veio' :mot_admin_v
\q
\endif
\if :sempapel_v <> :nulo
\echo '796: quem nao tem papel leu o pedido pela visao:' :sempapel_v
\q
\endif
\if :status_oper_v <> PENDING
\echo '796: operador perdeu o SELECT das colunas sem telefone:' :status_oper_v
\q
\endif
\if :servico_v <> +5541900000001
\echo '796: service_role perdeu o numero inteiro:' :servico_v
\q
\endif
\echo '796: visao confere (admin/manager inteiro, operador/leitor mascarado, sem papel nada)'


-- 3) O telefone pela TABELA nao sai para quem nao e admin/manager. Le como operador e
--    como admin, cada um em transacao propria que desfaz; tem de dar erro de permissao
--    nos dois (admin tambem: o numero inteiro so vem pela visao).
\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated"
\set QUIET off
SELECT set_config('teste.uid', '00000000-0000-0000-0000-000000000093', false) \g /dev/null
DO $$
BEGIN
  PERFORM (customer_phone::text) FROM public.lalamove_orders;
  RAISE EXCEPTION '796: telefone ainda sai direto da tabela (operador)';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE '796: telefone fechado na tabela para o operador';
END $$;

\connect -reuse-previous=on "dbname=lalamove_pii796 user=authenticated"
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
