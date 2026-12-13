-- Advisor `security_definer_view`: `vw_colaboradores` foi criada sem
-- `security_invoker`, entao executa como o owner (`postgres`) e ignora o RLS de
-- `ext_colaboradores`. Correcao de uma linha.
--
-- Nao ha regressao possivel hoje:
--   * unico consumidor e a edge `external-companies` (service_role, que tem
--     BYPASSRLS e nao e afetado pela opcao);
--   * a policy de leitura de `ext_colaboradores` e `USING (true)` para
--     `authenticated`, entao quem ja enxergava a view continua enxergando as
--     mesmas linhas.
ALTER VIEW public.vw_colaboradores SET (security_invoker = true);

-- Falha alto (e desfaz) se a opcao nao tiver sido aplicada.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname = 'vw_colaboradores'
       AND coalesce(array_to_string(c.reloptions, ','), '') LIKE '%security_invoker=true%'
  ) THEN
    RAISE EXCEPTION 'vw_colaboradores continua sem security_invoker';
  END IF;
END;
$$;