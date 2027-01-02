-- Volta da 20261231000600. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- A chave e a funcao so existem para ligar a exigencia do segundo fator; nada
-- de dado e apagado aqui alem da linha da chave, que nasceu nesta migration.
BEGIN;
DROP FUNCTION IF EXISTS public.segundo_fator_exigido();
DELETE FROM public.feature_flags WHERE name = 'segundo-fator-obrigatorio';
COMMIT;
