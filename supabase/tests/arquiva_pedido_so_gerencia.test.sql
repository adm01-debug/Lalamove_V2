-- E167: arquivar e da gerencia; o desfazer nao apaga o arquivamento.
\set QUIET on
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on

-- 1. Operador em aal2: edita o pedido normal, mas nao arquiva, nao inventa autor nem desarquiva.
SET teste.uid = '00000000-0000-0000-0000-00000000aaaa'; SET teste.papel = operator; SET teste.aal = aal2;
\echo 'operador_edita_normal'
UPDATE public.lalamove_orders SET lalamove_status = 'PICKED_UP' WHERE id = '00000000-0000-0000-0000-000000000001';
\echo 'operador_arquiva'
UPDATE public.lalamove_orders SET archived_at = now(), archive_reason = 'teste' WHERE id = '00000000-0000-0000-0000-000000000001';
\echo 'operador_inventa_autor'
UPDATE public.lalamove_orders SET archived_by = '00000000-0000-0000-0000-00000000aaaa' WHERE id = '00000000-0000-0000-0000-000000000001';
SELECT count(*) AS arquivados_apos_operador FROM public.lalamove_orders WHERE archived_at IS NOT NULL;

-- 2. Gerente arquiva: autor vem da sessao, data do banco, motivo obrigatorio.
SET teste.papel = manager;
\echo 'gerente_sem_motivo'
UPDATE public.lalamove_orders SET archived_at = now() WHERE id = '00000000-0000-0000-0000-000000000001';
\echo 'gerente_motivo_vazio'
UPDATE public.lalamove_orders SET archived_at = now(), archive_reason = '   ' WHERE id = '00000000-0000-0000-0000-000000000001';
\echo 'gerente_arquiva'
UPDATE public.lalamove_orders SET archived_at = '2000-01-01', archived_by = '00000000-0000-0000-0000-00000000bbbb', archive_reason = 'pedido duplicado' WHERE id = '00000000-0000-0000-0000-000000000001';
SELECT archived_by = '00000000-0000-0000-0000-00000000aaaa' AS autor_da_sessao, archived_at > now() - interval '1 minute' AS data_do_banco, archive_reason
  FROM public.lalamove_orders WHERE id = '00000000-0000-0000-0000-000000000001';

-- 3. Ja arquivado, operador nao desarquiva nem troca o motivo.
SET teste.papel = operator;
\echo 'operador_desarquiva'
UPDATE public.lalamove_orders SET archived_at = NULL, archived_by = NULL, archive_reason = NULL WHERE id = '00000000-0000-0000-0000-000000000001';
\echo 'operador_troca_motivo'
UPDATE public.lalamove_orders SET archive_reason = 'outro' WHERE id = '00000000-0000-0000-0000-000000000001';
SELECT count(*) AS ainda_arquivado FROM public.lalamove_orders WHERE id = '00000000-0000-0000-0000-000000000001' AND archived_at IS NOT NULL AND archive_reason = 'pedido duplicado';

-- 4. Insert da API por operador ja arquivado e recusado.
\echo 'operador_insere_arquivado'
INSERT INTO public.lalamove_orders (id, lalamove_status, archived_at, archive_reason)
  VALUES ('00000000-0000-0000-0000-000000000003', 'ASSIGNED_DRIVER', now(), 'x');
\echo 'operador_insere_normal'
INSERT INTO public.lalamove_orders (id, lalamove_status) VALUES ('00000000-0000-0000-0000-000000000004', 'ASSIGNED_DRIVER');

-- 4b. Gerente com o pedido ja arquivado troca motivo e autor: nada do registro muda.
SET teste.papel = manager;
\echo 'gerente_arquiva_segundo'
UPDATE public.lalamove_orders
   SET archived_at = now(), archived_by = '00000000-0000-0000-0000-00000000aaaa', archive_reason = 'pedido duplicado'
 WHERE id = '00000000-0000-0000-0000-000000000002';
SELECT archived_at IS NOT NULL AS arquivado_por_sessao_sem_uid FROM public.lalamove_orders WHERE id = '00000000-0000-0000-0000-000000000002';
SET teste.papel = manager;
\echo 'gerente_troca_registro_do_arquivado'
UPDATE public.lalamove_orders SET archive_reason = 'outro motivo' WHERE id = '00000000-0000-0000-0000-000000000002';
UPDATE public.lalamove_orders SET archived_at = '2000-01-01' WHERE id = '00000000-0000-0000-0000-000000000002';
SET teste.papel = admin;
\echo 'admin_troca_autor_e_data_do_registro'
UPDATE public.lalamove_orders
   SET archived_by = '00000000-0000-0000-0000-00000000bbbb', archived_at = '2000-01-01', archive_reason = NULL
 WHERE id = '00000000-0000-0000-0000-000000000002';
SELECT archived_by = '00000000-0000-0000-0000-00000000aaaa' AS autor_do_arquivamento,
       archived_at > now() - interval '1 minute' AS data_do_arquivamento,
       archive_reason = 'pedido duplicado' AS motivo_intacto
  FROM public.lalamove_orders WHERE id = '00000000-0000-0000-0000-000000000002';

-- 5. A sessao de gerencia pode desarquivar.
SET teste.papel = manager;
\echo 'gerente_desarquiva'
UPDATE public.lalamove_orders SET archived_at = NULL, archived_by = NULL, archive_reason = NULL WHERE id = '00000000-0000-0000-0000-000000000001';
SELECT count(*) AS desarquivados FROM public.lalamove_orders WHERE id = '00000000-0000-0000-0000-000000000001' AND archived_at IS NULL AND archived_by IS NULL AND archive_reason IS NULL;

-- 6. O desfazer, rodado como o conferente roda (arquivo solto, sem transacao externa), para inteiro
--    se ha arquivamento e nao tira nada: coluna, gatilho e dados continuam.
RESET teste.uid; RESET teste.papel; RESET teste.aal;
UPDATE public.lalamove_orders SET archived_at = now(), archived_by = '00000000-0000-0000-0000-00000000aaaa', archive_reason = 'pedido duplicado' WHERE id = '00000000-0000-0000-0000-000000000002';
UPDATE public.drivers SET archived_at = now(), archived_by = '00000000-0000-0000-0000-00000000aaaa', archive_reason = 'motorista saiu' WHERE id = '00000000-0000-0000-0000-0000000000d1';
\echo 'desfazer_com_arquivamento_pedido'
\o /dev/null
\i supabase/rollbacks/20261230140000_pedido_arquiva_em_vez_de_apagar.sql
\o
SELECT 'rollback recusado' AS chamada, archived_at IS NOT NULL AS arquivamento_preservado,
       archived_by = '00000000-0000-0000-0000-00000000aaaa' AS autor_preservado
  FROM public.lalamove_orders WHERE id = '00000000-0000-0000-0000-000000000001'
UNION ALL
SELECT 'rollback recusado', archived_at IS NOT NULL, archived_by IS NOT NULL
  FROM public.drivers WHERE id = '00000000-0000-0000-0000-0000000000d1';
SELECT count(*) AS gatilho_continua FROM pg_trigger WHERE tgname = 'lalamove_orders_arquiva_so_gerencia';
SELECT count(*) AS policies_continuam FROM pg_policies WHERE schemaname = 'public' AND tablename = 'lalamove_orders' AND policyname = 'Operators can update orders';

-- 7. Sem arquivamento, o desfazer roda e retira as colunas e o gatilho; e uma vez so (BEGIN/COMMIT).
UPDATE public.lalamove_orders SET archived_at = NULL, archived_by = NULL, archive_reason = NULL;
UPDATE public.drivers SET archived_at = NULL, archived_by = NULL, archive_reason = NULL;
\echo 'desfazer_sem_arquivamento'
\o /dev/null
\i supabase/rollbacks/20261230140000_pedido_arquiva_em_vez_de_apagar.sql
\o
SELECT count(*) AS colunas_apos_desfazer FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name IN ('lalamove_orders', 'drivers')
   AND column_name IN ('archived_at', 'archived_by', 'archive_reason');
SELECT count(*) AS gatilho_apos_desfazer FROM pg_trigger WHERE tgname = 'lalamove_orders_arquiva_so_gerencia';
SELECT count(*) AS policies_delete_originais FROM pg_policies WHERE schemaname = 'public' AND policyname = 'Managers can delete orders';
