-- Desfaz a E167. Devolve as policies ANTES da migration: DELETE de pedido e de
-- motorista volta a existir para gerencia/admin. As colunas ficam (nada e perdido).
DROP POLICY IF EXISTS "Operators can update orders" ON public.lalamove_orders;
CREATE POLICY "Operators can update orders" ON public.lalamove_orders
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'operator'::public.app_role)
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role))
    AND current_aal2()
  );

DROP POLICY IF EXISTS "Managers can update drivers" ON public.drivers;
CREATE POLICY "Managers can update drivers" ON public.drivers
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role))
    AND current_aal2()
  );

CREATE POLICY "Managers can delete orders" ON public.lalamove_orders
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'manager'::public.app_role) AND current_aal2());
CREATE POLICY "Admins can delete drivers" ON public.drivers
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND current_aal2());

DROP INDEX IF EXISTS public.lalamove_orders_arquivados_idx;
ALTER TABLE public.lalamove_orders DROP COLUMN IF EXISTS archived_at, DROP COLUMN IF EXISTS archived_by, DROP COLUMN IF EXISTS archive_reason;
ALTER TABLE public.drivers        DROP COLUMN IF EXISTS archived_at, DROP COLUMN IF EXISTS archived_by, DROP COLUMN IF EXISTS archive_reason;
