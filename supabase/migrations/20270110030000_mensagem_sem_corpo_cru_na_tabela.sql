-- As telas leem as mensagens por `notification_messages_operator_view` (20270110009000): la o corpo
-- (`body_preview`) sai mascarado e o `metadata` fica so com as chaves permitidas.
-- A 20270110017000 fechou `recipient_phone` na tabela, mas deixou `body_preview` e `metadata` legiveis
-- direto por `authenticated`: o corpo cru podia trazer telefone e o metadata podia trazer campo de fora
-- da visao. Aqui as duas colunas saem da leitura direta da tabela, como o telefone ja saiu.
-- A leitura continua coluna a coluna; escrita, regras de linha e chave de servico nao mudam.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/, mesmo nome.

DO $$
DECLARE
  fechadas text[] := ARRAY['recipient_phone', 'body_preview', 'metadata'];
  cols text;
  abertas text;
BEGIN
  IF to_regclass('public.notification_messages_operator_view') IS NULL THEN
    RAISE EXCEPTION 'falta a visao notification_messages_operator_view: aplique a 20270110009000 antes';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(fechadas) c
              WHERE NOT EXISTS (SELECT 1 FROM pg_attribute
                                 WHERE attrelid = 'public.notification_messages'::regclass
                                   AND attname = c AND NOT attisdropped)) THEN
    RAISE EXCEPTION 'notification_messages: coluna esperada nao encontrada';
  END IF;

  -- Leitura direta: tudo menos as tres que so saem pela visao.
  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO cols
    FROM pg_attribute
   WHERE attrelid = 'public.notification_messages'::regclass
     AND attnum > 0 AND NOT attisdropped
     AND attname <> ALL (fechadas);
  IF cols IS NULL THEN
    RAISE EXCEPTION 'notification_messages: nenhuma coluna aberta sobrou';
  END IF;

  -- A leitura de TABELA sai por inteiro (REVOKE de coluna nao apaga o GRANT de tabela) e volta coluna a
  -- coluna. A escrita nao e tocada: o que o papel podia inserir/atualizar continua igual.
  EXECUTE 'REVOKE SELECT ON public.notification_messages FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON public.notification_messages TO authenticated', cols);

  -- Confere na mesma transacao: qualquer sobra desfaz tudo.
  IF EXISTS (SELECT 1 FROM unnest(fechadas) c
              WHERE has_column_privilege('authenticated', 'public.notification_messages', c, 'SELECT')
                 OR has_column_privilege('anon', 'public.notification_messages', c, 'SELECT')) THEN
    RAISE EXCEPTION 'notification_messages: a leitura direta de corpo ou metadata continua aberta';
  END IF;
  IF has_table_privilege('authenticated', 'public.notification_messages', 'SELECT')
     OR has_table_privilege('anon', 'public.notification_messages', 'SELECT') THEN
    RAISE EXCEPTION 'notification_messages: SELECT de tabela voltou';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.notification_messages', 'id', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.notification_messages', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.notification_messages', 'INSERT') THEN
    RAISE EXCEPTION 'notification_messages: leitura ou escrita de rotina perdida';
  END IF;
END
$$;
