-- Desfaz 20261231000700.
--
-- O que volta: nada em dado e nada em coluna. A volta so apaga a funcao de conferencia. Se um desfazer ja
-- chamou `remover_coluna_se_vazia` e a coluna foi removida, isso nao volta aqui (a coluna estava vazia por
-- definicao, entao nada de dado se perde).
--
-- O que NAO se perde: nenhuma tabela, coluna ou linha. Esta mudanca nao tirou nada.
DROP FUNCTION IF EXISTS public.remover_coluna_se_vazia(text, text, text);
