-- Telefone digitado no pedido nunca some (decisao do dono, 27/12).
--
-- Gatilho comum nao dispara em sessao de replicacao (`session_replication_role = replica`), usada em
-- restauracao e copia de dados. Os dois que recusam alterar, excluir e esvaziar a tabela passam a
-- valer sempre, como ja e no Promo Hello.
-- Idempotente. Volta: supabase/rollbacks/20270110010500_telefone_digitado_trava_sempre.sql.
ALTER TABLE public.pedido_telefones_digitados ENABLE ALWAYS TRIGGER so_acrescenta;
ALTER TABLE public.pedido_telefones_digitados ENABLE ALWAYS TRIGGER so_acrescenta_truncate;
