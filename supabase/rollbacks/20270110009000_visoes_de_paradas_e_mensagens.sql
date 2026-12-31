-- Volta da 20270110009000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Antes de rodar: nenhuma tela publicada pode estar lendo estas visoes.
--
-- A funcao `mascarar_telefones` NAO e dropada aqui: `orders_operator_view`,
-- `drivers_safe_view` e `mascarar_telefones_json` (todos ja na main) dependem dela e o
-- DROP derrubava a volta inteira com `cannot drop function ... because other objects
-- depend on it`, deixando o banco num estado misto. Ela e inofensiva sem as visoes desta
-- migration; quem precisar remove-la usa o rollback de quem a criou (20270110008000).
DROP VIEW IF EXISTS public.lalamove_stops_operator_view;
DROP VIEW IF EXISTS public.notification_messages_operator_view;
DROP FUNCTION IF EXISTS public.mascarar_telefones(text);
