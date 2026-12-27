-- erro: function public.enfileirar_atividade_bitrix24() does not exist
-- motivo: a funcao foi removida por 20261221150000, que ordena antes deste
-- REVOKE. O marcador sai em _fim.sql.
CREATE FUNCTION public.enfileirar_atividade_bitrix24() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RETURN NEW; END';
