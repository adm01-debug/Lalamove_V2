-- Desfaz 20270110017000.
--
-- O que volta a ser como antes: as cinco visoes voltam a rodar com o dono sem decidir por papel (o estado do
-- banco antes desta migration, medido em producao: security_invoker=false).
--
-- O que NAO volta: o SELECT de `lalamove_stops.contact_phone` e de `notification_messages.recipient_phone`
-- na tabela. A volta nunca devolve leitura de telefone direto na tabela, nem SELECT de tabela em `drivers`,
-- `lalamove_orders` ou `lalamove_stops`. Essa e a parte da correcao que protege o dado: reaplicar a migration
-- restabelece a decisao por papel, e nao ha como voltar a exposicao por volta.
--
-- A escrita (INSERT/UPDATE) nao muda em nenhum dos dois sentidos.

DO $$
DECLARE
  alvo text;
  cols text;
  escrita text;
BEGIN
  FOREACH alvo IN ARRAY ARRAY[
    'drivers_safe_view', 'orders_operator_view', 'lalamove_stops_operator_view',
    'notification_messages_operator_view'
  ] LOOP
    IF to_regclass('public.' || alvo) IS NULL THEN
      CONTINUE;
    END IF;
    EXECUTE format('ALTER VIEW public.%I RESET (security_invoker)', alvo);
  END LOOP;

  FOREACH alvo IN ARRAY ARRAY['lalamove_stops', 'notification_messages'] LOOP
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO cols
      FROM pg_attribute
     WHERE attrelid = ('public.' || alvo)::regclass AND attnum > 0 AND NOT attisdropped
       AND attname NOT IN ('contact_phone', 'recipient_phone');
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO escrita
      FROM pg_attribute
     WHERE attrelid = ('public.' || alvo)::regclass AND attnum > 0 AND NOT attisdropped;

    EXECUTE format('REVOKE SELECT, INSERT, UPDATE ON public.%I FROM anon, authenticated', alvo);
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', cols, alvo);
    EXECUTE format('GRANT INSERT (%s), UPDATE (%s) ON public.%I TO authenticated', escrita, escrita, alvo);
  END LOOP;
END
$$;