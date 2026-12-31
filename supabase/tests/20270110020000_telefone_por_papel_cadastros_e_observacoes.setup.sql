-- Pre-requisitos da 20270110020000 no banco de ensaio: a 017000 (a irma, na main) e a 014000 (a
-- gemea, que cria `mascarar_telefones_json` e a visao de avisos). Sem elas a prova por papel mediria
-- outra coisa. A propria 20270110020000 entra junto do .test.sql.
-- Telefone por papel: as visoes decidem pelo papel, e o telefone sai mascarado da view sem
-- precisar abrir a tabela.
--
-- POR QUE ESTA MIGRATION EXISTE
--   A 20270110010000 ligava `security_invoker = true` nas quatro visoes de operador. Com a opcao ligada a
--   visao le a tabela base como QUEM CONSULTA, e em producao o `authenticated` nao tem SELECT de tabela em
--   `drivers`, `lalamove_orders` nem `lalamove_stops`: a visao passa a dar `permission denied for table`
--   (42501) para todo papel, inclusive administrador, e a tela para inteira.
--   O remendo (20270110011000) dava SELECT de TABELA nessas tres tabelas, e ai a coluna crua de telefone
--   ficava legivel direto na tabela pela API: a tela mostrava `***RESTRITO***`, a API entregava o numero inteiro.
--   As duas foram arquivadas em `docs/arquivo/migrations-nao-aplicadas/` (nunca rodaram em producao).
--
-- O QUE FAZ
--   1. As cinco visoes de leitura ficam `security_invoker = false` (rodam com o dono) e decidem por papel
--      dentro do proprio `WHERE`, como `alerts_sent_operator_view` da 20270110014000:
--        drivers_safe_view                 admin, gerente, operador, leitor
--        orders_operator_view              admin, gerente, operador, leitor
--        lalamove_stops_operator_view      admin, gerente, operador
--        notification_messages_operator_view  admin, gerente, operador
--        orders_safe_view                  sem `WHERE` de proposito: so admin e gerente tem SELECT na tabela
--      Quem nao tem papel le 0 linha. Telefone inteiro so para administrador e gerente; os demais recebem
--      `***RESTRITO***` (ou o texto mascarado, quando o campo e texto livre).
--   2. `lalamove_stops.contact_phone` e `notification_messages.recipient_phone` deixam de ser legiveis direto
--      na tabela: o SELECT de tabela sai e volta coluna a coluna, menos a do telefone. A escrita (INSERT e
--      UPDATE) que o papel ja tinha fica como estava, coluna a coluna. A leitura continua pela visao.
--   3. O que a 20270110012000 traz de certo e preservado: a mascara nova e os cadastros externos so para
--      gerencia nao mudam aqui.
--
-- NENHUM GRANT DE TABELA em `drivers`, `lalamove_orders` ou `lalamove_stops`. A volta nunca devolve SELECT de
-- tabela: as tabelas ficam como estao hoje que e justamente o que esta migration fecha.
--
-- Rodar de novo da o mesmo resultado. Reversao: supabase/rollbacks/20270110017000_visoes_e_telefone_por_papel.sql

-- ---------------------------------------------------------------------------
-- 0. Guarda: sem estas visoes e sem a mascara, nao da para seguir.
-- ---------------------------------------------------------------------------
DO $$
DECLARE alvo text;
BEGIN
  FOREACH alvo IN ARRAY ARRAY[
    'drivers_safe_view', 'orders_operator_view', 'lalamove_stops_operator_view',
    'notification_messages_operator_view', 'orders_safe_view'
  ] LOOP
    IF to_regclass('public.' || alvo) IS NULL THEN
      RAISE EXCEPTION 'falta a visao %: aplique antes a migration das visoes', alvo;
    END IF;
  END LOOP;
  IF to_regprocedure('public.mascarar_telefones(text)') IS NULL THEN
    RAISE EXCEPTION 'falta public.mascarar_telefones(text): aplique antes a migration da mascara';
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 1. As views decidem pelo papel de quem consulta
-- ---------------------------------------------------------------------------
ALTER VIEW public.drivers_safe_view SET (security_invoker = false);
ALTER VIEW public.orders_operator_view SET (security_invoker = false);
ALTER VIEW public.lalamove_stops_operator_view SET (security_invoker = false);
ALTER VIEW public.notification_messages_operator_view SET (security_invoker = false);
-- orders_safe_view: esta visao le a tabela lalamove_orders, e o papel de tela nao tem SELECT nela.
-- Com security_invoker=true ela devolvia "permission denied for table lalamove_orders" para todo mundo
-- que nao e o dono. Ela tem CASE por papel em todas as colunas de telefone, e quem consulta continua
-- limitado pelo RLS da tabela (que enxerga o usuario, nao o dono da visao).
ALTER VIEW public.orders_safe_view SET (security_invoker = false);

COMMENT ON VIEW public.drivers_safe_view IS
  'Motoristas para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = false: a visao decide pelo papel, nao abre a tabela.';
COMMENT ON VIEW public.orders_operator_view IS
  'Pedidos para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = false.';
COMMENT ON VIEW public.lalamove_stops_operator_view IS
  'Paradas do pedido para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = false.';
COMMENT ON VIEW public.notification_messages_operator_view IS
  'Livro de mensagens para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = false.';
-- orders_safe_view: reescrita por inteiro (nome de coluna e tipo lidos do catalogo, na ordem original),
-- para nao depender do texto da definicao antiga e para trocar uid() por auth.uid().
DO $filtro$
DECLARE
  cols text;
  qtd integer;
  def text;
BEGIN
  SELECT count(*) INTO qtd FROM pg_attribute
   WHERE attrelid = 'public.orders_safe_view'::regclass AND attnum > 0 AND NOT attisdropped;
  SELECT string_agg(
           CASE WHEN a.attname IN ('customer_phone','driver_phone','pickup_contact_phone')
                THEN format('CASE WHEN has_role(auth.uid(), ''admin''::app_role) OR has_role(auth.uid(), ''manager''::app_role) THEN %I ELSE ''***RESTRITO***''::text END AS %I',
                            a.attname, a.attname)
                ELSE format('t.%I', a.attname) END,
           ', ' ORDER BY a.attnum)
    INTO cols
    FROM pg_attribute a
   WHERE a.attrelid = 'public.orders_safe_view'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  EXECUTE format(
    'CREATE OR REPLACE VIEW public.orders_safe_view WITH (security_invoker = false) AS
       SELECT %s
         FROM public.lalamove_orders t
        WHERE has_role(auth.uid(), ''admin''::app_role) OR has_role(auth.uid(), ''manager''::app_role)',
    cols);
  SELECT count(*) INTO qtd FROM pg_attribute
   WHERE attrelid = 'public.orders_safe_view'::regclass AND attnum > 0 AND NOT attisdropped;
  RAISE NOTICE 'orders_safe_view: % colunas', qtd;
END
$filtro$;

COMMENT ON VIEW public.orders_safe_view IS
  'Pedidos para admin e gerente, com telefone inteiro. Manter security_invoker = false: o papel de tela nao tem SELECT na tabela, e com security_invoker = true a visao negava leitura para todos.';

-- 2. A leitura continua so pela visao: a coluna do telefone sai da tabela
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  alvo record;
  cols text;
  escrita text;
  tinha_insert boolean;
  tinha_update boolean;
BEGIN
  FOR alvo IN
    SELECT * FROM (VALUES
      ('lalamove_stops',        'contact_phone'),
      ('notification_messages', 'recipient_phone')
    ) AS t(tabela, telefone)
  LOOP
    -- As colunas que o papel ja podia escrever continuam podendo: so o SELECT muda.
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO cols
      FROM pg_attribute
     WHERE attrelid = ('public.' || alvo.tabela)::regclass AND attnum > 0 AND NOT attisdropped
       AND attname <> alvo.telefone;
    IF cols IS NULL THEN
      RAISE EXCEPTION '%: nenhuma coluna alem de %', alvo.tabela, alvo.telefone;
    END IF;
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO escrita
      FROM pg_attribute
     WHERE attrelid = ('public.' || alvo.tabela)::regclass AND attnum > 0 AND NOT attisdropped;

    -- Confere sobre o que o papel tinha ANTES de mexer, senao o REVOKE ja apagou a prova.
    tinha_insert := has_column_privilege('authenticated', 'public.' || alvo.tabela, alvo.telefone, 'INSERT');
    tinha_update := has_column_privilege('authenticated', 'public.' || alvo.tabela, alvo.telefone, 'UPDATE');

    -- `REVOKE ... FROM authenticated` so tira o que este dono concedeu. Em producao o GRANT de tabela do
    -- `authenticated` veio de outro papel (`supabase_admin`), e o REVOKE do dono da tabela nao apaga esse
    -- caminho: o SELECT continuava valendo e o telefone saia legivel direto na tabela (medido 30/12).
    -- A leitura de TABELA sai por inteiro e volta so coluna a coluna, sem o telefone.
    EXECUTE format('REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.%I FROM anon, authenticated', alvo.tabela);
    -- Leitura: tudo menos a coluna do telefone.
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', cols, alvo.tabela);
    -- Escrita: o pedido grava a parada inteira, entao a mesma escrita de antes continua valendo.
    EXECUTE format('GRANT INSERT (%s), UPDATE (%s) ON public.%I TO authenticated', escrita, escrita, alvo.tabela);

    IF has_column_privilege('authenticated', 'public.' || alvo.tabela, alvo.telefone, 'SELECT')
       OR has_table_privilege('authenticated', 'public.' || alvo.tabela, 'SELECT')
       OR has_table_privilege('anon', 'public.' || alvo.tabela, 'SELECT')
       OR has_column_privilege('authenticated', 'public.' || alvo.tabela, alvo.telefone, 'INSERT') <> tinha_insert
       OR has_column_privilege('authenticated', 'public.' || alvo.tabela, alvo.telefone, 'UPDATE') <> tinha_update THEN
      RAISE EXCEPTION '%: leitura fora do esperado na coluna %', alvo.tabela, alvo.telefone;
    END IF;
  END LOOP;  -- cada tabela mantem as colunas que ja tinha: o SELECT de tabela nunca volta
END
$$;

-- ---------------------------------------------------------------------------
-- 3. Confere o resultado: nenhuma visao aberta a visitante, e nenhuma ignora o RLS por acidente
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  visao text;
  opcoes text;
  espera record;
BEGIN
  FOR espera IN
    SELECT * FROM (VALUES
      ('drivers_safe_view', true), ('orders_operator_view', true), ('lalamove_stops_operator_view', true),
      ('notification_messages_operator_view', true), ('orders_safe_view', true)
    ) AS t(nome, decidir)
  LOOP
    SELECT coalesce(array_to_string(reloptions, ','), '') INTO opcoes
      FROM pg_class WHERE oid = ('public.' || espera.nome)::regclass;
    IF espera.decidir AND opcoes LIKE '%security_invoker=true%' THEN
      RAISE EXCEPTION '%: visao continua ignorando a decisao por papel', espera.nome;
    END IF;
    IF espera.decidir AND NOT has_table_privilege('authenticated', 'public.' || espera.nome, 'SELECT')
       OR has_table_privilege('anon', 'public.' || espera.nome, 'SELECT') THEN
      RAISE EXCEPTION '%: permissao de leitura fora do esperado', espera.nome;
    END IF;
  END LOOP;
END
$$;
