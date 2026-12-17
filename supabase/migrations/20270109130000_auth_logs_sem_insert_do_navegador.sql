-- Item G-10: `Authenticated can insert auth logs` liberava INSERT em
-- `auth_logs` para admin, manager, operator E viewer — qualquer conta logada
-- podia forjar registro de acesso pela API do navegador. Log de acesso
-- forjavel nao serve para investigar acesso: quem invadiu apaga o rastro
-- inserindo um login falso.
--
-- O unico produtor legitimo e a edge `new-device-alert`
-- (`index.ts:341`), que grava com service_role e nao passa por RLS. As demais
-- tabelas do item ja estao fechadas em producao: `tracking_events`,
-- `rate_limit_logs` e `system_logs` nao tem policy de INSERT nenhuma.
--
-- A leitura fica como esta: admin ve tudo; cada usuario ve o proprio historico
-- (`Users can view own auth logs`), o que o item pede ("amarrar o log de login
-- ao proprio usuario").
--
-- Reverter:
--   CREATE POLICY "Authenticated can insert auth logs" ON public.auth_logs
--     FOR INSERT TO authenticated WITH CHECK (...);  -- ver historico do git

DROP POLICY IF EXISTS "Authenticated can insert auth logs" ON public.auth_logs;

-- Guarda: se sobrar qualquer INSERT para usuario logado, a migration quebra.
DO $$
DECLARE sobra text;
BEGIN
  SELECT policyname INTO sobra
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'auth_logs'
     AND cmd = 'INSERT'
     AND ('authenticated' = ANY(roles) OR 'anon' = ANY(roles) OR 'public' = ANY(roles))
   LIMIT 1;
  IF sobra IS NOT NULL THEN
    RAISE EXCEPTION 'auth_logs ainda aceita INSERT de usuario: %', sobra;
  END IF;
END $$;
