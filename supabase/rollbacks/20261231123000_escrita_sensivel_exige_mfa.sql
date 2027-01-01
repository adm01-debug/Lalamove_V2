-- Volta da 20261231123000 (E166): devolve as policies de escrita ao estado que a
-- conferencia leu no banco real antes da migration, so por papel, sem segundo fator.
-- Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Antes de rodar: conferir que ninguem depende do segundo fator nessas tres tabelas.
-- Conferido: o rascunho devolve o original (laudo da #1884).
BEGIN;
DROP POLICY IF EXISTS "Admins can delete drivers" ON public."drivers";
CREATE POLICY "Admins can delete drivers" ON public.drivers AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role));
DROP POLICY IF EXISTS "Managers can insert drivers" ON public."drivers";
CREATE POLICY "Managers can insert drivers" ON public.drivers AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role)));
DROP POLICY IF EXISTS "Managers can update drivers" ON public."drivers";
CREATE POLICY "Managers can update drivers" ON public.drivers AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role)));
DROP POLICY IF EXISTS "Managers can delete orders" ON public."lalamove_orders";
CREATE POLICY "Managers can delete orders" ON public.lalamove_orders AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role)));
DROP POLICY IF EXISTS "Operators can update orders" ON public."lalamove_orders";
CREATE POLICY "Operators can update orders" ON public.lalamove_orders AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'operator'::app_role)));
DROP POLICY IF EXISTS "Admins can delete stops" ON public."lalamove_stops";
CREATE POLICY "Admins can delete stops" ON public.lalamove_stops AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role));
DROP POLICY IF EXISTS "Managers can update stops" ON public."lalamove_stops";
CREATE POLICY "Managers can update stops" ON public.lalamove_stops AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role)));
COMMIT;
