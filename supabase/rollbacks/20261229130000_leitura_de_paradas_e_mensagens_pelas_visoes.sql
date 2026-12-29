-- Volta da 20261229130000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Repoe a leitura das tabelas como estava em 27/12/2026. As visoes continuam.
-- `IF EXISTS`: quando o rollback roda sobre a fila inteira, a tabela pode ja ter
-- sido removida por migration posterior; o grant que sobra e o que interessa.
DO $$
BEGIN
  IF to_regclass('public.lalamove_stops') IS NOT NULL THEN
    GRANT SELECT ON public.lalamove_stops TO authenticated;
  END IF;
  IF to_regclass('public.notification_messages') IS NOT NULL THEN
    GRANT SELECT ON public.notification_messages TO authenticated;
  END IF;
END $$;
