-- Desfaz a E167. Devolve as policies ANTES da migration: DELETE de pedido e de
-- motorista volta a existir para gerencia/admin. As colunas ficam (nada e perdido).
BEGIN;
-- E167: desfazer so enquanto ninguem arquivou. Se ha pedido ou motorista com a
-- marca de arquivamento, o desfazer para inteiro e diz o que guardar: retirar as
-- colunas apagaria o autor, a data e o motivo do arquivamento.
LOCK TABLE public.lalamove_orders, public.drivers IN ACCESS EXCLUSIVE MODE;

-- Guarda antes do primeiro DROP (20261230140000 e 20270106100000, desfazer conferido pelo mural 12348).
DO $guarda$
DECLARE
  v_pedidos integer;
  v_motoristas integer;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'lalamove_orders'
       AND column_name IN ('archived_at', 'archived_by', 'archive_reason')
  ) THEN
    EXECUTE $q$
      SELECT count(*) FROM public.lalamove_orders
       WHERE archived_at IS NOT NULL OR archived_by IS NOT NULL OR archive_reason IS NOT NULL
    $q$ INTO v_pedidos;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'drivers'
       AND column_name IN ('archived_at', 'archived_by', 'archive_reason')
  ) THEN
    EXECUTE $q$
      SELECT count(*) FROM public.drivers
       WHERE archived_at IS NOT NULL OR archived_by IS NOT NULL OR archive_reason IS NOT NULL
    $q$ INTO v_motoristas;
  END IF;
  IF coalesce(v_pedidos, 0) > 0 OR coalesce(v_motoristas, 0) > 0 THEN
    RAISE EXCEPTION 'E167: desfazer recusado: ha % pedido(s) e % motorista(s) arquivado(s); retirar as colunas apagaria o arquivamento. Guarde o dado antes.',
      coalesce(v_pedidos, 0), coalesce(v_motoristas, 0)
      USING ERRCODE = 'dependent_objects_still_exist';
  END IF;
END $guarda$;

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

DROP POLICY IF EXISTS "Managers can delete orders" ON public.lalamove_orders;
CREATE POLICY "Managers can delete orders" ON public.lalamove_orders
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'manager'::public.app_role) AND current_aal2());
DROP POLICY IF EXISTS "Admins can delete drivers" ON public.drivers;
CREATE POLICY "Admins can delete drivers" ON public.drivers
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND current_aal2());

-- A trava de arquivamento (funcao e gatilhos) sai junto com as colunas que ela protege.
DROP TRIGGER IF EXISTS lalamove_orders_arquiva_so_gerencia ON public.lalamove_orders;
DROP FUNCTION IF EXISTS public.guard_lalamove_order_archive();

DROP INDEX IF EXISTS public.lalamove_orders_arquivados_idx;
ALTER TABLE public.lalamove_orders DROP COLUMN IF EXISTS archived_at, DROP COLUMN IF EXISTS archived_by, DROP COLUMN IF EXISTS archive_reason;
ALTER TABLE public.drivers        DROP COLUMN IF EXISTS archived_at, DROP COLUMN IF EXISTS archived_by, DROP COLUMN IF EXISTS archive_reason;
COMMIT;
