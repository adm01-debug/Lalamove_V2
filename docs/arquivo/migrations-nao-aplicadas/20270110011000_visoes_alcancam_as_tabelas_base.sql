-- Uma visao `security_invoker = true` le a tabela base como QUEM CONSULTA, nao como o
-- dono da view. Em producao o `authenticated` nunca recebeu SELECT de tabela nas quatro
-- tabelas por tras das visoes: o acesso sempre foi por coluna (`lalamove_stops.contact_phone`
-- liberada, `lalamove_orders.customer_phone`/`.driver_phone`/`.pickup_contact_phone` e
-- `drivers.phone` NAO). Sem grant de tabela a visao devolve `permission denied for table`
-- (42501) para TODO papel, inclusive admin, e a tela para inteira.
--
-- Medido antes daqui, com o ACL da producao:
--
--   lalamove_stops_operator_view, invoker=true   -> 42501 para admin, gerente, operador
--   lalamove_stops_operator_view, com SELECT na tabela -> admin 1 linha com o telefone
--                                                         operador 1 linha `***RESTRITO***`
--                                                         leitor 0 linhas (RLS)
--
-- O que NAO se abre: coluna de telefone crua continua sem grant. O grant e de tabela
-- porque `security_invoker = true` exige que o papel da consulta possa ler a relacao que
-- a view cita; o mascaramento por papel continua na EXPRESSAO da view, e o RLS da tabela
-- continua valendo (e justamente o que a invoker passa a respeitar).
--
-- Rodar de novo da mesma coisa. Volta: supabase/rollbacks/, mesmo nome.

DO $$
DECLARE
  base text;
  visao text;
  achadas int := 0;
  tinha_escrita boolean;
BEGIN
  FOR base, visao IN
    SELECT * FROM (VALUES
      ('lalamove_stops',        'lalamove_stops_operator_view'),
      ('notification_messages', 'notification_messages_operator_view'),
      ('lalamove_orders',       'orders_safe_view')
    ) AS t(base, visao)
  LOOP
    IF to_regclass('public.' || base) IS NULL THEN
      RAISE EXCEPTION 'falta a tabela %', base;
    END IF;
    IF to_regclass('public.' || visao) IS NULL THEN
      RAISE EXCEPTION 'falta a visao %: aplique a migration das visoes antes', visao;
    END IF;

    -- Escrita que ja existia (o update do pedido) fica como esta; o que nao pode e
    -- esta migration passar a liberar escrita nova.
    tinha_escrita := has_table_privilege('authenticated', 'public.' || base,
                       'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER');

    EXECUTE format('GRANT SELECT ON TABLE public.%I TO authenticated', base);
    achadas := achadas + 1;

    IF NOT has_table_privilege('authenticated', 'public.' || base, 'SELECT') THEN
      RAISE EXCEPTION '%: authenticated continua sem ler a tabela', base;
    END IF;
    -- Grant so de leitura: nunca escrita nova.
    IF NOT tinha_escrita AND has_table_privilege('authenticated', 'public.' || base,
         'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') THEN
      RAISE EXCEPTION '%: authenticated ganhou escrita que nao existia', base;
    END IF;
    IF has_table_privilege('anon', 'public.' || base, 'SELECT') THEN
      RAISE EXCEPTION '%: anon passou a ler', base;
    END IF;
  END LOOP;

  IF achadas <> 3 THEN
    RAISE EXCEPTION 'esperava 3 tabelas base, ajustei %', achadas;
  END IF;
END
$$;
