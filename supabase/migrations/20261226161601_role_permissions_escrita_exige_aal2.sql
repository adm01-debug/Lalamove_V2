-- role_permissions gravava sem o segundo fator.
--
-- A policy FOR ALL "Admins can manage role_permissions" (20251231115949) segue
-- viva: o DROP de 20260108144121 usou outro nome ("... role permissions", com
-- espaco). Como policies permissivas combinam com OR, exigir aal2 so nas de
-- INSERT/UPDATE/DELETE nao bastaria: a FOR ALL tem de sair.
--
-- Mesmo modelo de public.permissions (20270110003000): escrita exige admin com
-- aal2; a leitura segue em "Authorized roles can view role_permissions"
-- (admin/manager em aal1).
--
-- Rollback:
--   CREATE POLICY "Admins can manage role_permissions" ON public.role_permissions
--     FOR ALL USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can manage role_permissions" ON public.role_permissions;

DROP POLICY IF EXISTS "Admins can insert role permissions" ON public.role_permissions;
CREATE POLICY "Admins can insert role permissions" ON public.role_permissions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

DROP POLICY IF EXISTS "Admins can update role permissions" ON public.role_permissions;
CREATE POLICY "Admins can update role permissions" ON public.role_permissions
  FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2())
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

DROP POLICY IF EXISTS "Admins can delete role permissions" ON public.role_permissions;
CREATE POLICY "Admins can delete role permissions" ON public.role_permissions
  FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

-- Prova: nenhuma escrita sem aal2, e a leitura de admin/manager continua.
DO $$
DECLARE
  v_sobrando integer;
  v_leitura integer;
BEGIN
  SELECT count(*) INTO v_sobrando
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'role_permissions'
    AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
    AND coalesce(with_check, qual, '') NOT LIKE '%current_aal2%';

  IF v_sobrando > 0 THEN
    RAISE EXCEPTION 'role_permissions: % policy(s) de escrita ficaram sem aal2', v_sobrando;
  END IF;

  SELECT count(*) INTO v_leitura
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'role_permissions'
    AND cmd = 'SELECT'
    AND coalesce(qual, '') LIKE '%has_role%';

  IF v_leitura = 0 THEN
    RAISE EXCEPTION 'role_permissions: leitura de admin/manager sumiu';
  END IF;
END $$;
