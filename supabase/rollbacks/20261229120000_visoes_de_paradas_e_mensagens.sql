-- Volta da 20261229120000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Antes de rodar: nenhuma tela publicada pode estar lendo estas visoes.
DROP VIEW IF EXISTS public.lalamove_stops_operator_view;
DROP VIEW IF EXISTS public.notification_messages_operator_view;
DROP FUNCTION IF EXISTS public.mascarar_telefones(text);
