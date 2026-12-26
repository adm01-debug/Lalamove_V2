-- erro: policy de seguranca sem exigencia de aal2: Service role full access alert configs
-- motivo: policy de seed (20260828000001) para service_role, que ja ignora RLS;
-- o guard de aal2 nao a lista entre as excecoes.
DROP POLICY IF EXISTS "Service role full access alert configs" ON public.alert_configurations;
