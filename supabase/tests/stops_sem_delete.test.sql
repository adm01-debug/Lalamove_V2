-- E167: depois da 20270110027000, nenhum papel apaga linha de pedido, motorista ou parada, em
-- nenhum dos dois niveis de login; a correcao de parada e a insercao continuam funcionando.
-- Cada papel roda como o usuario logado roda: SET ROLE authenticated com a sessao de teste.
\set QUIET on
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on

-- 1. Contagem de partida (tres tabelas: 2 pedidos, 1 motorista e 3 paradas).
SELECT 'partida' AS marca,
       (SELECT count(*) FROM public.lalamove_orders) AS pedidos,
       (SELECT count(*) FROM public.drivers) AS motoristas,
       (SELECT count(*) FROM public.lalamove_stops) AS paradas;
\echo '-- policy de apagar parada antes da migration (esperado 1)'
-- A policy de parada que a migration tem de retirar esta aqui.
SELECT count(*) AS policy_de_apagar_parada_na_partida FROM pg_policies
 WHERE schemaname = 'public' AND tablename = 'lalamove_stops' AND cmd = 'DELETE';

-- 2. A migration sai da transacao inteira sem policy de DELETE. Rodada uma vez, ela acha e
--    retira a policy de parada; rodada de novo, nao muda nada.
\echo '-- aplica a migration duas vezes'
\o /dev/null
\i supabase/migrations/20270110027000_stops_sem_delete.sql
\i supabase/migrations/20270110027000_stops_sem_delete.sql
\o
SELECT 'depois_da_migration' AS marca,
       (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename IN ('lalamove_orders', 'drivers', 'lalamove_stops') AND cmd = 'DELETE') AS policies_delete,
       (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'lalamove_stops' AND policyname = 'Managers can update stops') AS update_da_parada,
       (SELECT count(*) FROM public.lalamove_stops) AS paradas;

-- 3. Todos os papeis, nos dois niveis de login, apagando as tres tabelas. Toda tentativa e
--    recusada pelo banco e nada sai: as contagens do fim tem de ser as da partida.
SET teste.uid = '00000000-0000-0000-0000-00000000aaaa';
SET teste.papel = admin;   SET teste.aal = aal1; SET ROLE authenticated;
\echo 'admin_aal1_pedidos'
DELETE FROM public.lalamove_orders;
\echo 'admin_aal1_motoristas'
DELETE FROM public.drivers;
\echo 'admin_aal1_paradas'
DELETE FROM public.lalamove_stops;   RESET ROLE;
SET teste.papel = admin;   SET teste.aal = aal2; SET ROLE authenticated;
\echo 'admin_aal2_pedidos'
DELETE FROM public.lalamove_orders;
\echo 'admin_aal2_motoristas'
DELETE FROM public.drivers;
\echo 'admin_aal2_paradas'
DELETE FROM public.lalamove_stops;   RESET ROLE;
SET teste.papel = manager; SET teste.aal = aal1; SET ROLE authenticated;
\echo 'gerencia_aal1_pedidos'
DELETE FROM public.lalamove_orders;
\echo 'gerencia_aal1_motoristas'
DELETE FROM public.drivers;
\echo 'gerencia_aal1_paradas'
DELETE FROM public.lalamove_stops;   RESET ROLE;
SET teste.papel = manager; SET teste.aal = aal2; SET ROLE authenticated;
\echo 'gerencia_aal2_pedidos'
DELETE FROM public.lalamove_orders;
\echo 'gerencia_aal2_motoristas'
DELETE FROM public.drivers;
\echo 'gerencia_aal2_paradas'
DELETE FROM public.lalamove_stops;   RESET ROLE;
SET teste.papel = operator; SET teste.aal = aal1; SET ROLE authenticated;
\echo 'operador_aal1_pedidos'
DELETE FROM public.lalamove_orders;
\echo 'operador_aal1_motoristas'
DELETE FROM public.drivers;
\echo 'operador_aal1_paradas'
DELETE FROM public.lalamove_stops;   RESET ROLE;
SET teste.papel = operator; SET teste.aal = aal2; SET ROLE authenticated;
\echo 'operador_aal2_pedidos'
DELETE FROM public.lalamove_orders;
\echo 'operador_aal2_motoristas'
DELETE FROM public.drivers;
\echo 'operador_aal2_paradas'
DELETE FROM public.lalamove_stops;   RESET ROLE;
SET teste.papel = viewer;  SET teste.aal = aal1; SET ROLE authenticated;
\echo 'visitante_aal1_pedidos'
DELETE FROM public.lalamove_orders;
\echo 'visitante_aal1_motoristas'
DELETE FROM public.drivers;
\echo 'visitante_aal1_paradas'
DELETE FROM public.lalamove_stops;   RESET ROLE;
SET teste.papel = viewer;  SET teste.aal = aal2; SET ROLE authenticated;
\echo 'visitante_aal2_pedidos'
DELETE FROM public.lalamove_orders;
\echo 'visitante_aal2_motoristas'
DELETE FROM public.drivers;
\echo 'visitante_aal2_paradas'
DELETE FROM public.lalamove_stops;   RESET ROLE;
SELECT 'apos_as_tentativas' AS marca,
       (SELECT count(*) FROM public.lalamove_orders) AS pedidos,
       (SELECT count(*) FROM public.drivers) AS motoristas,
       (SELECT count(*) FROM public.lalamove_stops) AS paradas;

-- Ninguem apaga nem com filtro explicito de linha.
SET teste.papel = admin; SET teste.aal = aal2; SET ROLE authenticated;
\echo 'admin_aal2_parada_especifica'
DELETE FROM public.lalamove_stops WHERE id = '00000000-0000-0000-0000-0000000000b1';
\echo 'admin_aal2_paradas_com_filtro'
DELETE FROM public.lalamove_stops WHERE stop_index >= 0;
\echo 'admin_aal2_pedido_especifico'
DELETE FROM public.lalamove_orders WHERE id = '00000000-0000-0000-0000-0000000000a1';
\echo 'admin_aal2_motorista_especifico'
DELETE FROM public.drivers WHERE id = '00000000-0000-0000-0000-0000000000d1';
RESET ROLE;
SELECT 'apos_delete_com_filtro' AS marca, (SELECT count(*) FROM public.lalamove_stops) AS paradas,
       (SELECT count(*) FROM public.lalamove_orders) AS pedidos,
       (SELECT count(*) FROM public.drivers) AS motoristas;

-- 5. A tela continua funcionando: gerencia em segundo fator corrige a parada e a API do
--    operador insere parada nova.
SET teste.papel = manager; SET teste.aal = aal2; SET ROLE authenticated;
\echo 'gerencia_aal2_corrige_parada'
UPDATE public.lalamove_stops SET remarks = 'corrigido pela tela' WHERE id = '00000000-0000-0000-0000-0000000000b2';
RESET ROLE;
SET teste.papel = operator; SET teste.aal = aal2; SET ROLE authenticated;
\echo 'operador_aal2_insere_parada'
INSERT INTO public.lalamove_stops (id, order_id, stop_index, address, contact_name, contact_phone, remarks)
  VALUES ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a2', 1, 'Rua D, 40', 'Davi', NULL, NULL);
RESET ROLE;
RESET teste.uid; RESET teste.papel; RESET teste.aal;
SELECT 'escrita_da_tela' AS marca,
       (SELECT remarks FROM public.lalamove_stops WHERE id = '00000000-0000-0000-0000-0000000000b2') AS parada_corrigida,
       (SELECT count(*) FROM public.lalamove_stops WHERE id = '00000000-0000-0000-0000-0000000000b9') AS parada_nova;

-- 6. O desfazer roda solto (como o conferente roda) e nao devolve o poder de apagar.
\echo 'desfazer'
\o /dev/null
\i supabase/rollbacks/20270110027000_stops_sem_delete.sql
\o
SELECT 'apos_desfazer' AS marca,
       (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename IN ('lalamove_orders', 'drivers', 'lalamove_stops') AND cmd = 'DELETE') AS policies_delete;
SET teste.uid = '00000000-0000-0000-0000-00000000aaaa'; SET teste.papel = admin; SET teste.aal = aal2;
SET ROLE authenticated;
\echo 'depois_do_desfazer_admin_aal2_parada'
DELETE FROM public.lalamove_stops WHERE id = '00000000-0000-0000-0000-0000000000b1';
RESET ROLE;
RESET teste.uid; RESET teste.papel; RESET teste.aal;
SELECT 'fim' AS marca, (SELECT count(*) FROM public.lalamove_stops) AS paradas,
       (SELECT count(*) FROM public.lalamove_orders) AS pedidos,
       (SELECT count(*) FROM public.drivers) AS motoristas;