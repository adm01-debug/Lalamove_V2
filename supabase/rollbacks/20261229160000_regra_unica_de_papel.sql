-- Rollback de 20261229160000_regra_unica_de_papel.sql (item 860).
--
-- Devolve a leitura de alert_configurations para o estado anterior (admin e
-- manager com segundo fator) e remove o helper. Nao toca em has_role, que e
-- anterior a esta migration, nem em webhook_events, que esta migration nao mudou.

BEGIN;

DROP POLICY IF EXISTS "Operational roles can view alert configs" ON public.alert_configurations;
CREATE POLICY "Admins managers can view alert configs"
  ON public.alert_configurations FOR SELECT TO authenticated
  USING ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'))
         AND public.current_aal2());

DROP FUNCTION IF EXISTS public.has_min_role(uuid, app_role);

COMMIT;