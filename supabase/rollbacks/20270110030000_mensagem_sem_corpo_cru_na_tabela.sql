-- Desfaz 20270110030000.
--
-- O que NAO volta: a leitura direta de `body_preview` e `metadata` por `authenticated`. Pelo desenho da
-- 20270110017000 o corpo e o metadata so saem pela visao; o desfazer nao devolve exposicao.
-- O que volta: a leitura direta de `recipient_phone` (estado deixado pela 20270110017000, que continua
-- responsavel por essa coluna) e a leitura de tabela NAO volta: a volta e sempre coluna a coluna.

DO $$
DECLARE
  fechadas text[] := ARRAY['body_preview', 'metadata'];
  cols text;
BEGIN
  IF to_regclass('public.notification_messages') IS NULL THEN
    RAISE EXCEPTION 'notification_messages nao existe';
  END IF;

  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO cols
    FROM pg_attribute
   WHERE attrelid = 'public.notification_messages'::regclass
     AND attnum > 0 AND NOT attisdropped
     AND attname <> ALL (fechadas);
  IF cols IS NULL THEN
    RAISE EXCEPTION 'notification_messages: nenhuma coluna aberta sobrou';
  END IF;

  EXECUTE 'REVOKE SELECT ON public.notification_messages FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON public.notification_messages TO authenticated', cols);

  IF NOT has_column_privilege('authenticated', 'public.notification_messages', 'recipient_phone', 'SELECT')
     OR has_column_privilege('authenticated', 'public.notification_messages', 'body_preview', 'SELECT')
     OR has_column_privilege('authenticated', 'public.notification_messages', 'metadata', 'SELECT')
     OR has_table_privilege('authenticated', 'public.notification_messages', 'SELECT') THEN
    RAISE EXCEPTION 'notification_messages: a volta nao ficou no esperado';
  END IF;
END
$$;
