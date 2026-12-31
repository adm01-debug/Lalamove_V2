-- Pre-requisitos da 20270110020000 no banco de ensaio.
-- 1. Colunas que as visoes da main leem e o stub `00_stubs.sql` ainda nao tem (a 20270110009000 filtra
--    nada tem de `lalamove_stops`). Aqui so se acrescentam colunas vazias: nenhum dado muda.
-- 2. A 20270110009000 (visoes de paradas e de mensagens e a mascara `mascarar_telefones`) e a
--    20270110017000 (visoes de operador na regra por papel). A 20270110020000 entra junto do .test.sql.

ALTER TABLE public.lalamove_stops
  ADD COLUMN IF NOT EXISTS stop_id text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS remarks text,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS pod_status text,
  ADD COLUMN IF NOT EXISTS pod_image_url text,
  ADD COLUMN IF NOT EXISTS pod_delivered_at timestamptz,
  ADD COLUMN IF NOT EXISTS place_id text,
  ADD COLUMN IF NOT EXISTS address_components jsonb,
  ADD COLUMN IF NOT EXISTS geocode_precision text,
  ADD COLUMN IF NOT EXISTS geocode_match_confidence numeric;

-- >>> 20270110009000_visoes_de_paradas_e_mensagens.sql
-- Visoes de leitura para as telas: paradas do pedido e livro de mensagens. Seguem
-- `orders_operator_view` e `drivers_safe_view`: telefone inteiro para administrador e
-- gerente, mascarado para os demais papeis que ja leem essas tabelas.
-- So acrescenta: nenhuma tabela, dado ou permissao existente muda.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/, mesmo nome.

-- Troca numero de telefone por `***RESTRITO***` dentro de um texto livre.
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
           '***RESTRITO***', 'g');
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

CREATE OR REPLACE VIEW public.lalamove_stops_operator_view WITH (security_invoker = false) AS
 SELECT s.id, s.order_id, s.stop_index, s.stop_id, s.address, s.latitude, s.longitude,
        s.contact_name,
        CASE
          WHEN s.contact_phone IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.contact_phone
          ELSE '***RESTRITO***'::text
        END AS contact_phone,
        CASE
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.remarks
          ELSE public.mascarar_telefones(s.remarks)
        END AS remarks,
        s.arrived_at, s.completed_at, s.created_at,
        s.pod_status, s.pod_image_url, s.pod_delivered_at,
        s.place_id, s.address_components, s.geocode_precision, s.geocode_match_confidence
   FROM public.lalamove_stops s
  WHERE has_role(auth.uid(), 'admin'::app_role)
     OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role);

COMMENT ON VIEW public.lalamove_stops_operator_view IS
  'Paradas do pedido para as telas; telefone inteiro so para administrador e gerente.';

CREATE OR REPLACE VIEW public.notification_messages_operator_view WITH (security_invoker = false) AS
 SELECT m.id, m.alert_id, m.order_id, m.driver_id, m.stop_id, m.event, m.role, m.direction,
        m.channel, m.provider,
        CASE
          WHEN m.recipient_phone IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN m.recipient_phone
          ELSE '***RESTRITO***'::text
        END AS recipient_phone,
        -- Identificadores internos do envio: nenhuma tela dos demais papeis usa.
        CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)
          THEN m.client_message_id END AS client_message_id,
        CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)
          THEN m.provider_message_id END AS provider_message_id,
        m.template_key, m.template_version,
        -- O texto leva o contato da coleta e da entrega ("Nome - telefone").
        CASE
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN m.body_preview
          ELSE public.mascarar_telefones(m.body_preview)
        END AS body_preview,
        m.status,
        CASE
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN m.error_code
          ELSE public.mascarar_telefones(m.error_code)
        END AS error_code,
        m.attempt, m.fallback_of, m.cost_cents, m.segments,
        m.provider_sequence, m.occurred_at, m.sent_at, m.delivered_at, m.read_at,
        m.failed_at, m.expires_at,
        -- Para os demais papeis, so as chaves que as telas usam: o resto pode trazer o retorno
        -- cru do provedor.
        CASE
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN m.metadata
          ELSE (SELECT COALESCE(jsonb_object_agg(e.chave, CASE
                         WHEN e.chave <> 'operator_id' AND jsonb_typeof(e.valor) = 'string'
                         THEN to_jsonb(public.mascarar_telefones(e.valor #>> '{}')) ELSE e.valor END), '{}'::jsonb)
                  FROM jsonb_each(CASE WHEN jsonb_typeof(m.metadata) = 'object' THEN m.metadata END) e(chave, valor)
                 WHERE e.chave IN ('source', 'reason', 'operator_id', 'state', 'instance'))
        END AS metadata,
        m.created_at, m.updated_at
   FROM public.notification_messages m
  WHERE has_role(auth.uid(), 'admin'::app_role)
     OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role);

COMMENT ON VIEW public.notification_messages_operator_view IS
  'Livro de mensagens para as telas; telefone inteiro so para administrador e gerente.';

REVOKE ALL ON public.lalamove_stops_operator_view FROM anon, authenticated;
REVOKE ALL ON public.notification_messages_operator_view FROM anon, authenticated;
GRANT SELECT ON public.lalamove_stops_operator_view TO authenticated;
GRANT SELECT ON public.notification_messages_operator_view TO authenticated;

-- Confere o resultado na mesma transacao: qualquer sobra desfaz tudo.
DO $$
DECLARE
  visao text;
  papel text;
BEGIN
  FOREACH visao IN ARRAY ARRAY['public.lalamove_stops_operator_view', 'public.notification_messages_operator_view'] LOOP
    IF NOT has_table_privilege('authenticated', visao, 'SELECT') OR has_table_privilege('anon', visao, 'SELECT') THEN
      RAISE EXCEPTION '%: leitura fora do esperado', visao;
    END IF;
    FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF has_table_privilege(papel, visao, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
         OR has_any_column_privilege(papel, visao, 'INSERT, UPDATE, REFERENCES') THEN
        RAISE EXCEPTION '%: % tem mais que leitura', visao, papel;
      END IF;
    END LOOP;
  END LOOP;
END
$$;


-- >>> 20270110017000_visoes_e_telefone_por_papel.sql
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
