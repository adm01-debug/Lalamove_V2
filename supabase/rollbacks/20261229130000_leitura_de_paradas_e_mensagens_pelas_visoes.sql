-- Volta da 20270110010000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Repoe a leitura das tabelas como estava em 27/12/2026. As visoes continuam.
GRANT SELECT ON public.lalamove_stops TO authenticated;
GRANT SELECT ON public.notification_messages TO authenticated;
