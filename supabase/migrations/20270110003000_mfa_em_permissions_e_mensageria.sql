-- Item 855: o segundo fator so existia no front.
--
-- `ip_whitelist` e `password_reset_requests` ja exigem `current_aal2()` nas
-- policies (20261212120000_mfa_aal2_crud_sensivel.sql). `permissions` e
-- `messaging_settings` ficaram de fora: quem roubasse apenas a senha de um
-- admin alterava permissao de papel e configuracao de mensageria pela API,
-- sem o codigo do app - ou seja, o MFA do front nao protegia nada nelas.
--
-- O que passa a valer:
--   permissions        - escrita (INSERT/UPDATE/DELETE) exige aal2. A leitura
--                        continua para admin/manager em aal1, porque as telas
--                        de perfil precisam da matriz para renderizar o menu.
--   messaging_settings - escrita exige aal2. Operador/gerente seguem lendo em
--                        aal1 (tela de Mensageria abre sem segundo fator).
--
-- Rollback:
--   DROP POLICY "Admins can insert permissions" ON public.permissions;
--   CREATE POLICY "Admins can insert permissions" ON public.permissions
--     FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
--   DROP POLICY "Admins can update permissions" ON public.permissions;
--   CREATE POLICY "Admins can update permissions" ON public.permissions
--     FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
--   DROP POLICY "Admins can delete permissions" ON public.permissions;
--   CREATE POLICY "Admins can delete permissions" ON public.permissions
--     FOR DELETE USING (public.has_role(auth.uid(), 'admin'));
--   DROP POLICY "admin edita configuracao de mensageria" ON public.messaging_settings;
--   CREATE POLICY "admin edita configuracao de mensageria" ON public.messaging_settings
--     FOR ALL USING (public.has_role(auth.uid(), 'admin'))
--     WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can insert permissions" ON public.permissions;
CREATE POLICY "Admins can insert permissions" ON public.permissions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

DROP POLICY IF EXISTS "Admins can update permissions" ON public.permissions;
CREATE POLICY "Admins can update permissions" ON public.permissions
  FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2())
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

DROP POLICY IF EXISTS "Admins can delete permissions" ON public.permissions;
CREATE POLICY "Admins can delete permissions" ON public.permissions
  FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

DROP POLICY IF EXISTS "admin edita configuracao de mensageria" ON public.messaging_settings;
CREATE POLICY "admin edita configuracao de mensageria" ON public.messaging_settings
  FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2())
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

-- Prova 1: nenhuma escrita sobra sem aal2.
DO $$
DECLARE
  v_sobrando integer;
BEGIN
  SELECT count(*) INTO v_sobrando
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('permissions', 'messaging_settings')
    AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
    AND policyname <> 'service role gerencia configuracao de mensageria'
    AND coalesce(with_check, qual, '') NOT LIKE '%current_aal2%';

  IF v_sobrando > 0 THEN
    RAISE EXCEPTION 'Item 855: % policy(s) de escrita ficaram sem aal2', v_sobrando;
  END IF;
END $$;

-- Prova 2: a leitura continua liberada para admin/manager em aal1.
DO $$
DECLARE
  v_leitura integer;
BEGIN
  SELECT count(*) INTO v_leitura
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('permissions', 'messaging_settings')
    AND cmd = 'SELECT'
    AND coalesce(qual, '') LIKE '%has_role%';

  IF v_leitura < 2 THEN
    RAISE EXCEPTION 'Item 855: leitura de permissions/messaging_settings sumiu (%). A tela quebraria para papel sem segundo fator.', v_leitura;
  END IF;
END $$;
