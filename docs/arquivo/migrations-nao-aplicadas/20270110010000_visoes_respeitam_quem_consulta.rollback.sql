-- Desfaz 20270110010000: as visoes voltam a rodar com o dono e a ignorar o RLS.
-- Use so se as telas NAO estiverem lendo pelas visoes ainda.

DO $$
DECLARE
  alvo text;
BEGIN
  FOREACH alvo IN ARRAY ARRAY[
    'lalamove_stops_operator_view',
    'notification_messages_operator_view',
    'orders_operator_view',
    'drivers_safe_view'
  ]
  LOOP
    IF to_regclass('public.' || alvo) IS NULL THEN
      CONTINUE;
    END IF;
    EXECUTE format('ALTER VIEW public.%I RESET (security_invoker)', alvo);
  END LOOP;
END
$$;