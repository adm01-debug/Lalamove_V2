-- Volta da 20270110013000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Repoe a leitura das tabelas como estava em 29/12/2026. As visoes continuam.
GRANT SELECT ON public.lalamove_stops TO authenticated;
GRANT SELECT ON public.notification_messages TO authenticated;
GRANT SELECT (notes, blacklist_reason) ON public.drivers TO authenticated;
GRANT SELECT (internal_notes, cancellation_notes, metadata) ON public.lalamove_orders TO authenticated;
