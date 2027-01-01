-- E167: depois da 20270110027000, nenhum papel apaga linha de pedido, motorista ou parada, em
-- nenhum dos dois niveis de login; a correcao de parada e a insercao continuam funcionando.
-- Roda cada papel como o usuario logado roda: SET ROLE authenticated e a sessao de teste.
\set QUIET on
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on

-- 1. Antes da migration, o DELETE de parada existe e o defeito e real: admin em segundo
--    fator apaga uma parada. (1 linha apagada na tabela de teste; no banco descartavel.)
SELECT count(*) AS delete_antes_da_migration FROM pg_policies
 WHERE schemaname = 'public' AND tablename = 'lalamove_stops' AND cmd = 'DELETE';
SET teste.uid = '00000000-0000-0000-0000-00000000aaaa'; SET teste.papel = admin; SET teste.aal = aal2;
SET ROLE authenticated;
\echo 'antes_admin_aal2_apaga_parada'
DELETE FROM public.lalamove_stops WHERE id = '00000000-0000-0000-0000-0000000000b1';
RESET ROLE;
SELECT 3 - count(*) AS paradas_apagadas_antes FROM public.lalamove_stops;
-- Repoe, para o resto do teste partir das tres paradas.
RESET ROLE;
INSERT INTO public.lalamove_stops (id, order_id, stop_index, address, contact_name, contact_phone, remarks)
VALUES ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 0, 'Rua A, 10', 'Ana', '11977776666', 'portaria')
ON CONFLICT (id) DO NOTHING;

-- 2. A migration sai da transacao inteira sem policy de DELETE; roda de novo e nao muda nada.
CREATE TEMP TABLE antes(papel text, aal text, tabela text, linhas bigint);
RESET teste.uid; RESET teste.papel; RESET teste.aal;
\o /dev/null
\i supabase/migrations/20270110027000_stops_sem_delete.sql
\i supabase/migrations/20270110027000_stops_sem_delete.sql
\o
\echo 'depois_da_migration'
SELECT count(*) AS policies_delete_nas_tres FROM pg_policies
 WHERE schemaname = 'public' AND tablename IN ('lalamove_orders', 'drivers', 'lalamove_stops') AND cmd = 'DELETE';
SELECT count(*) AS paradas_intactas FROM public.lalamove_stops;
SELECT count(*) AS pedidos_intactos FROM public.lalamove_orders;
SELECT count(*) AS motoristas_intactos FROM public.drivers;
SELECT count(*) AS update_da_parada_de_pe FROM pg_policies
 WHERE schemaname = 'public' AND tablename = 'lalamove_stops' AND policyname = 'Managers can update stops';

-- 3. Todos os papeis, nos dois niveis de login: cada tentativa de apagar e recusada e nao
--    apaga linha nenhuma, nas tres tabelas.
SET teste.uid = '00000000-0000-0000-0000-00000000aaaa';
DO $$
DECLARE
  v_papel text;
  v_aal   text;
  v_err   text;
  v_linhas bigint;
BEGIN
  FOREACH v_papel IN ARRAY ARRAY['admin', 'manager', 'operator', 'viewer'] LOOP
    FOREACH v_aal IN ARRAY ARRAY['aal1', 'aal2'] LOOP
      PERFORM set_config('teste.papel', v_papel, false);
      PERFORM set_config('teste.aal', v_aal, false);
      EXECUTE 'SET ROLE authenticated';
      PERFORM set_config('teste.parada', '0', false);
      IF (current_setting('teste.parada') = '0') THEN
        RAISE NOTICE 'papel % em %, apagando as tres tabelas', v_papel, v_aal;
      END IF;
      FOR v_linhas IN
        SELECT l FROM unnest(ARRAY[
          (SELECT count(*) FROM public.lalamove_orders),
          (SELECT count(*) FROM public.drivers),
          (SELECT count(*) FROM public.lalamove_stops)]) l
      LOOP
        PERFORM set_config('teste.parada', (v_linhas + 1)::text, false);
      END LOOP;
      EXECUTE 'DELETE FROM public.lalamove_orders';
      EXECUTE 'DELETE FROM public.drivers';
      EXECUTE 'DELETE FROM public.lalamove_stops';
      EXECUTE 'RESET ROLE';
      RAISE NOTICE 'papel % %, % linhas restantes (esperado 0 removidas: % %)', v_papel, v_aal,
        (SELECT count(*) FROM public.lalamove_stops),
        (SELECT count(*) FROM public.lalamove_orders), (SELECT count(*) FROM public.drivers);
    END LOOP;
  END LOOP;
END $$;
SELECT count(*) AS pedidos_apos_todas_tentativas FROM public.lalamove_orders;
SELECT count(*) AS motoristas_apos_todas_tentativas FROM public.drivers;
SELECT count(*) AS paradas_apos_todas_tentativas FROM public.lalamove_stops;

-- 4. A tela continua funcionando: gerencia em segundo fator corrige a parada e a API do
--    operador insere parada nova.
SET teste.papel = manager; SET teste.aal = aal2; SET teste.uid = '00000000-0000-0000-0000-00000000aaaa';
SET ROLE authenticated;
\echo 'gerencia_aal2_corrige_parada'
UPDATE public.lalamove_stops SET remarks = 'corrigido pela tela' WHERE id = '00000000-0000-0000-0000-0000000000b2';
RESET ROLE;
SET teste.papel = operator;
SET ROLE authenticated;
\echo 'operador_insere_parada'
INSERT INTO public.lalamove_stops (id, order_id, stop_index, address, contact_name, contact_phone, remarks)
  VALUES ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a2', 1, 'Rua D, 40', 'Davi', NULL, NULL);
RESET ROLE;
RESET teste.uid; RESET teste.papel; RESET teste.aal;
SELECT remarks AS parada_corrigida FROM public.lalamove_stops WHERE id = '00000000-0000-0000-0000-0000000000b2';
SELECT count(*) AS parada_nova_inserida FROM public.lalamove_stops WHERE id = '00000000-0000-0000-0000-0000000000b9';

-- 5. O desfazer roda solto (como o conferente roda) e nao devolve o poder de apagar.
\echo 'desfazer'
\o /dev/null
\i supabase/rollbacks/20270110027000_stops_sem_delete.sql
\o
SELECT count(*) AS policies_delete_apos_desfazer FROM pg_policies
 WHERE schemaname = 'public' AND tablename IN ('lalamove_orders', 'drivers', 'lalamove_stops') AND cmd = 'DELETE';
SET teste.uid = '00000000-0000-0000-0000-00000000aaaa'; SET teste.papel = admin; SET teste.aal = aal2;
SET ROLE authenticated;
\echo 'depois_do_desfazer_admin_aal2_apaga_parada'
DELETE FROM public.lalamove_stops WHERE id = '00000000-0000-0000-0000-0000000000b1';
RESET ROLE;
RESET teste.uid; RESET teste.papel; RESET teste.aal;
SELECT count(*) AS paradas_apos_desfazer FROM public.lalamove_stops;