-- A-058 / QA-252: `rate_limit_logs` nunca teve escritor — a tela Protecao > Rate
-- Limiting lia uma tabela permanentemente vazia. O escritor agora e a edge, que
-- registra a recusa da guarda de rede (migration 20261228140000/20261230120000).
--
-- A politica vigente ("Authenticated can insert rate limit logs",
-- 20260108144200) libera INSERT para viewer/operator/manager/admin. Com isso,
-- qualquer sessao do navegador fabrica linha falsa na tela de auditoria de
-- seguranca — inclusive "full" como um IP qualquer. A edge grava com
-- service_role, que nao depende de politica; o INSERT de `authenticated` sai.
--
-- Leitura por admin/manager continua como esta (politica "Admins can view...").

DROP POLICY IF EXISTS "Authenticated can insert rate limit logs" ON public.rate_limit_logs;
DROP POLICY IF EXISTS "System can insert rate limit logs" ON public.rate_limit_logs;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.rate_limit_logs FROM authenticated, anon;
GRANT SELECT ON public.rate_limit_logs TO authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'rate_limit_logs'
       AND cmd IN ('INSERT', 'ALL')
  ) THEN
    RAISE EXCEPTION 'rate_limit_logs ainda aceita INSERT por sessao de usuario';
  END IF;
END;
$$;