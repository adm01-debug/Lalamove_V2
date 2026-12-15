-- SQL recuperado do ledger de producao (supabase_migrations.schema_migrations).
--
-- A versao foi aplicada direto no banco e o arquivo do repositorio ficou so com comentario.
-- Sem o SQL aqui o check-migration-drift acusa divergencia de conteudo. O texto abaixo e o
-- statement exato registrado no ledger, entao rodar de novo nao tem efeito (DROP IF EXISTS / REVOKE).

DROP POLICY IF EXISTS "Public can view drivers" ON public.drivers;
DROP POLICY IF EXISTS "Public can insert drivers" ON public.drivers;
DROP POLICY IF EXISTS "Public can update drivers" ON public.drivers;
DROP POLICY IF EXISTS "Public can view orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Public can insert orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Public can update orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Public can view stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Public can insert stops" ON public.lalamove_stops;
DROP POLICY IF EXISTS "Public can view status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Public can insert status history" ON public.lalamove_status_history;
DROP POLICY IF EXISTS "Public can view incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Public can insert incidents" ON public.driver_incidents;
DROP POLICY IF EXISTS "Public can view approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Public can insert approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Public can update approvals" ON public.driver_approval_queue;
DROP POLICY IF EXISTS "Public can view tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Public can insert tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Public can update tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Public can delete tracking" ON public.active_tracking;
DROP POLICY IF EXISTS "Public can view tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Public can insert tracking events" ON public.tracking_events;
DROP POLICY IF EXISTS "Public can view alerts" ON public.alerts;
DROP POLICY IF EXISTS "Public can insert alerts" ON public.alerts;
DROP POLICY IF EXISTS "Public can update alerts" ON public.alerts;
DROP POLICY IF EXISTS "Public can delete alerts" ON public.alerts;
DROP POLICY IF EXISTS "Public can view alerts sent" ON public.alerts_sent;
DROP POLICY IF EXISTS "Public can insert alerts sent" ON public.alerts_sent;
