-- Telas leem paradas e mensagens por `lalamove_stops_operator_view` e
-- `notification_messages_operator_view` (20270110009000). As tabelas passam a liberar
-- coluna a coluna; coluna nova entra liberada quando este bloco for repetido.
-- Aplicar SO depois que as telas publicadas lerem pelas visoes.
-- Gravacao, regras de linha e chave de servico nao mudam.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/, mesmo nome.

DO $$
DECLARE
  alvo record;
  cols text;
BEGIN
  FOR alvo IN
    SELECT * FROM (VALUES
      ('lalamove_stops',        'lalamove_stops_operator_view',        ARRAY['contact_phone']),
      ('notification_messages', 'notification_messages_operator_view', ARRAY['recipient_phone', 'body_preview', 'metadata'])
    ) AS t(tabela, visao, pela_visao)
  LOOP
    IF to_regclass('public.' || alvo.visao) IS NULL THEN
      RAISE EXCEPTION 'falta a visao %: aplique a 20270110009000 antes', alvo.visao;
    END IF;

    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum)
      INTO cols
      FROM pg_attribute
     WHERE attrelid = ('public.' || alvo.tabela)::regclass
       AND attnum > 0 AND NOT attisdropped
       AND attname <> ALL (alvo.pela_visao);

    EXECUTE format('REVOKE SELECT ON public.%I FROM anon, authenticated', alvo.tabela);
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', cols, alvo.tabela);

    -- Confere na mesma transacao: qualquer sobra desfaz tudo.
    IF EXISTS (SELECT 1 FROM unnest(alvo.pela_visao) c
                WHERE has_column_privilege('authenticated', 'public.' || alvo.tabela, c, 'SELECT')
                   OR has_column_privilege('anon', 'public.' || alvo.tabela, c, 'SELECT')) THEN
      RAISE EXCEPTION '%: a leitura direta continua aberta', alvo.tabela;
    END IF;
    IF NOT has_column_privilege('authenticated', 'public.' || alvo.tabela, 'id', 'SELECT')
       OR NOT has_table_privilege('service_role', 'public.' || alvo.tabela, 'SELECT') THEN
      RAISE EXCEPTION '%: leitura de rotina perdida', alvo.tabela;
    END IF;
  END LOOP;
END
$$;
