-- erro: policy de seguranca sem exigencia de aal2: Service role full access alert configs
-- motivo: policy de seed (20260828000001) para service_role, que ja ignora RLS;
-- o guard de aal2 nao a lista entre as excecoes.
DROP POLICY IF EXISTS "Service role full access alert configs" ON public.alert_configurations;

-- No replay do zero esta migration sobe antes da 20270110009000 (que criou as duas em
-- producao): recria antes de refazer, senao o CREATE POLICY acha a versao antiga.
DROP POLICY IF EXISTS "Admins can view IP whitelist" ON public.ip_whitelist;
DROP POLICY IF EXISTS "Admins can view reset requests" ON public.password_reset_requests;
