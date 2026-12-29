-- Telefone por papel, parte 2: telas leem paradas, mensagens, pedidos e motoristas pelas visoes (20270110009000 e
-- 20270110012000). As tabelas passam a liberar coluna a coluna, sem telefone nem observacao; coluna nova entra liberada
-- quando este bloco for repetido.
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
      ('lalamove_stops',        'lalamove_stops_operator_view',        ARRAY['contact_phone', 'remarks']),
      ('notification_messages', 'notification_messages_operator_view', ARRAY['recipient_phone', 'body_preview', 'metadata',
                                                                             'error_code', 'client_message_id', 'provider_message_id']),
      ('drivers',               'drivers_safe_view',                   ARRAY['phone', 'notes', 'blacklist_reason']),
      ('lalamove_orders',       'orders_operator_view',                ARRAY['customer_phone', 'driver_phone', 'pickup_contact_phone',
                                                                             'internal_notes', 'cancellation_notes', 'metadata'])
    ) AS t(tabela, visao, pela_visao)
  LOOP
    IF to_regclass('public.' || alvo.visao) IS NULL THEN
      RAISE EXCEPTION 'falta a visao %: aplique antes a migration que a cria', alvo.visao;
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
