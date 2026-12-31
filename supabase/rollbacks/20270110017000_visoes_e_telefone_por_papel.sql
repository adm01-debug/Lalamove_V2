-- Desfaz 20270110017000.
--
-- O que volta a ser como antes: as cinco visoes voltam a rodar com o dono sem decidir por papel (o estado do
-- banco antes desta migration, medido em producao: security_invoker=false nas quatro primeiras, true na
-- orders_safe_view).
--
-- O que NAO volta: o SELECT de `lalamove_stops.contact_phone` e de `notification_messages.recipient_phone`
-- na tabela, e a leitura de TABELA nas duas. A volta nunca devolve leitura de telefone direto na tabela, nem
-- SELECT de tabela em `drivers`, `lalamove_orders` ou `lalamove_stops`. Essa e a parte da correcao que
-- protege o dado: reaplicar a migration restabelece a decisao por papel, e nao ha como voltar a exposicao
-- por volta.
--
-- O que nao e devolvido de proposito: DELETE, TRUNCATE, REFERENCES e TRIGGER de `authenticated` nas duas
-- tabelas. Nenhum deles le dado, e a 20270110010000 ja os tirou do caminho da tela; repor voltaria a abrir
-- caminho que ninguem usava.
--
-- A escrita que a tela usa (INSERT e UPDATE) volta coluna a coluna, com todas as colunas.

BEGIN;

DO $$
DECLARE
  alvo text;
  leitura text;
  escrita text;
BEGIN
  FOREACH alvo IN ARRAY ARRAY[
    'drivers_safe_view', 'orders_operator_view', 'lalamove_stops_operator_view',
    'notification_messages_operator_view', 'orders_safe_view'
  ] LOOP
    IF to_regclass('public.' || alvo) IS NULL THEN
      CONTINUE;
    END IF;
    EXECUTE 'ALTER VIEW public.' || quote_ident(alvo) || ' RESET (security_invoker)';
  END LOOP;

  FOREACH alvo IN ARRAY ARRAY['lalamove_stops', 'notification_messages'] LOOP
    -- Leitura: todas menos a do telefone. A volta nunca devolve leitura de telefone direto na tabela,
    -- nem que seja para "repor o original". Escrita: todas as colunas, como estava antes.
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO leitura
      FROM pg_attribute
     WHERE attrelid = ('public.' || alvo)::regclass AND attnum > 0 AND NOT attisdropped
       AND attname <> (CASE alvo WHEN 'lalamove_stops' THEN 'contact_phone' ELSE 'recipient_phone' END);
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO escrita
      FROM pg_attribute
     WHERE attrelid = ('public.' || alvo)::regclass AND attnum > 0 AND NOT attisdropped;

    -- Sem o par de parenteses o plpgsql compila o REVOKE antes de o nome ser sabido e erra a tabela;
    -- monta a instrucao inteira em texto e executa.
    -- O REVOKE do dono da tabela nao apaga concessao feita por outro papel (o caso desta producao): a
    -- leitura de tabela sai por inteiro e a escrita volta coluna a coluna.
    EXECUTE 'REVOKE SELECT, INSERT, UPDATE, TRUNCATE, REFERENCES, TRIGGER ON public.' || quote_ident(alvo) || ' FROM anon, authenticated';
    -- Volta ao estado medido em producao: a leitura era por coluna, cobrindo a tabela inteira.
    EXECUTE 'GRANT SELECT (' || leitura || ') ON public.' || quote_ident(alvo) || ' TO authenticated';
    EXECUTE 'GRANT INSERT (' || escrita || '), UPDATE (' || escrita || ') ON public.' || quote_ident(alvo) || ' TO authenticated';
  END LOOP;
END
$$;

COMMIT;
-- ---------------------------------------------------------------------------
-- Desfazer solto (mural 9225): `RAISE EXCEPTION` num `DO` aborta so o bloco; com `ON_ERROR_STOP=1`
-- o psql para, sem ele segue e executa o que vem depois. Rode sempre com
-- `psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>`; o BEGIN/COMMIT acima fecha a volta
-- inteira (este arquivo comeca em transacao), e um erro no meio nao deixa metade desfeita.
