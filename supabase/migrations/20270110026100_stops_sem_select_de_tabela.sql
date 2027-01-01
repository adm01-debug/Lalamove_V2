-- Recado do coordenador (mural, 30/12 00:03): `lalamove_stops.contact_phone` e legivel
-- HOJE pelo operador direto na tabela. Medido em producao (read-only):
--
--   lalamove_stops   authenticated SELECT de TABELA = true   <- o furo
--   drivers          authenticated SELECT de TABELA = false
--   lalamove_orders  authenticated SELECT de TABELA = false
--   drivers_safe_view, lalamove_stops_operator_view, orders_operator_view
--     -> security_invoker=false, mascara na expressao e WHERE por papel (ja corretas)
--   orders_safe_view -> security_invoker=true, SEM WHERE por papel (nao da linha para o
--     visitante por causa do RLS, mas a regra nova exige o WHERE explicito)
--   anon             sem SELECT em nenhuma das oito relacoes
--
-- O que esta migration faz:
--   1. REVOKE do SELECT de tabela em lalamove_stops e GRANT so das outras colunas, como
--      lalamove_orders ja faz. A tela continua pela visao.
--   2. orders_safe_view ganha o mesmo WHERE por papel das outras (admin, manager,
--      operator, viewer) e o comentario que diz a regra.
--   3. Conferencia que falha a transacao se qualquer uma das tres tabelas voltar a ser
--      legivel inteira por authenticated.
--
-- O que NAO faz: nao apaga dado, nao abre tabela para visitante e nao mexe nas funcoes
-- nem na API (edge usa service_role, que nao passa por estas visoes).
--
-- Motivo de cada coluna que continua aberta: nenhuma coluna de telefone, CPF, CNPJ,
-- e-mail, PIX ou salario fica legivel pela tabela depois daqui; o que sobra sao endereco,
-- coordenada, horario e POD, que a tela de paradas precisa sem passar por dado de pessoa.
--
-- Dependencia: esta migration nasce DEPOIS da 20270110017000 (visoes_e_telefone_por_papel),
-- que recria lalamove_stops_operator_view com o mesmo WHERE por papel e reescreve
-- orders_safe_view so para admin e gerente; aqui a orders_safe_view e reescrita por
-- ultimo com os quatro papeis (admin, manager, operator, viewer). Depois da 009000, as
-- colunas abertas aqui continuam sendo as que a tela de paradas le.
--
-- Rodar de novo da o mesmo resultado. Reversao: supabase/rollbacks/20270110026100_stops_sem_select_de_tabela.sql

-- ---------------------------------------------------------------------------
-- 1. lalamove_stops: sai o SELECT de tabela, entram as colunas que nao sao de pessoa
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  col text;
  liberadas text;
  tinha_select boolean;
BEGIN
  IF to_regclass('public.lalamove_stops') IS NULL THEN
    RAISE EXCEPTION 'falta a tabela lalamove_stops';
  END IF;
  tinha_select := has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT');
  RAISE NOTICE 'lalamove_stops: authenticated tinha SELECT de tabela = %', tinha_select;

  EXECUTE 'REVOKE SELECT ON public.lalamove_stops FROM anon, authenticated';

  SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum) INTO liberadas
    FROM pg_attribute a
   WHERE a.attrelid = 'public.lalamove_stops'::regclass
     AND a.attnum > 0
     AND NOT a.attisdropped
     AND a.attname <> 'contact_phone';

  EXECUTE 'GRANT SELECT (' || liberadas || ') ON public.lalamove_stops TO authenticated';

  IF has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_stops: a leitura inteira da tabela continua liberada';
  END IF;

  FOR col IN SELECT unnest(ARRAY['contact_name', 'remarks', 'contact_phone']) LOOP
    IF col <> 'contact_phone' AND NOT has_column_privilege('authenticated', 'public.lalamove_stops', col, 'SELECT') THEN
      RAISE EXCEPTION 'lalamove_stops.% ficou sem leitura: a tela de paradas pararia', col;
    END IF;
  END LOOP;

  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_stops.contact_phone continua legivel pela tabela';
  END IF;

  -- Lista fechada: qualquer coluna aberta fora daqui (ou fechada daqui) desfaz a migration,
  -- porque a tela de paradas le exatamente estas pela tabela e o telefone so pela visao.
  FOR col IN
    SELECT a.attname
      FROM pg_attribute a
     WHERE a.attrelid = 'public.lalamove_stops'::regclass
       AND a.attnum > 0
       AND NOT a.attisdropped
       AND a.attname NOT IN (
         'id', 'order_id', 'stop_index', 'stop_id', 'address', 'latitude', 'longitude',
         'contact_name', 'remarks', 'arrived_at', 'completed_at', 'created_at',
         'pod_status', 'pod_image_url', 'pod_delivered_at', 'place_id',
         'address_components', 'geocode_precision', 'geocode_match_confidence'
       )
  LOOP
    IF has_column_privilege('authenticated', 'public.lalamove_stops', col, 'SELECT') THEN
      RAISE EXCEPTION 'lalamove_stops.% ficou legivel pela tabela e nao esta na lista liberada', col;
    END IF;
  END LOOP;

  FOR col IN SELECT unnest(ARRAY[
    'id', 'order_id', 'stop_index', 'stop_id', 'address', 'latitude', 'longitude',
    'contact_name', 'remarks', 'arrived_at', 'completed_at', 'created_at',
    'pod_status', 'pod_image_url', 'pod_delivered_at', 'place_id',
    'address_components', 'geocode_precision', 'geocode_match_confidence'
  ]) LOOP
    IF NOT has_column_privilege('authenticated', 'public.lalamove_stops', col, 'SELECT') THEN
      RAISE EXCEPTION 'lalamove_stops.% ficou fechada: a tela de paradas pararia', col;
    END IF;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- 1b. orders_safe_view: nome novo por completo no mesmo ato do security_invoker.
--     O `ALTER VIEW ... SET (security_invoker = false)` acima fazia a visao ler a
--     tabela como a dona, mas a definicao no ar filtra so por administrador e
--     gerente: operador e leitor, que tem a lista de pedidos, perdiam a tela
--     (0 linha, era 1 nas visoes novas). Coluna e tipo lidos do catalogo, na
--     ordem original, para nao depender do texto da definicao antiga.
-- ---------------------------------------------------------------------------
DO $visto$
DECLARE
  cols text;
  qtd_primeiro integer;
  qtd integer;
  def text;
BEGIN
  SELECT count(*) INTO qtd_primeiro FROM pg_attribute
   WHERE attrelid = 'public.orders_safe_view'::regclass AND attnum > 0 AND NOT attisdropped;
  SELECT string_agg(
           CASE WHEN a.attname IN ('customer_phone', 'driver_phone', 'pickup_contact_phone')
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
        WHERE has_role(auth.uid(), ''admin''::app_role) OR has_role(auth.uid(), ''manager''::app_role)
           OR has_role(auth.uid(), ''operator''::app_role) OR has_role(auth.uid(), ''viewer''::app_role)',
    cols);
  SELECT count(*) INTO qtd FROM pg_attribute
   WHERE attrelid = 'public.orders_safe_view'::regclass AND attnum > 0 AND NOT attisdropped;
  IF qtd <> qtd_primeiro THEN
    RAISE EXCEPTION 'orders_safe_view: % colunas viraram %', qtd_primeiro, qtd;
  END IF;
  SELECT pg_get_viewdef('public.orders_safe_view'::regclass, true) INTO def;
  IF def NOT LIKE '%viewer%' THEN
    RAISE EXCEPTION 'orders_safe_view: o WHERE por papel nao foi escrito';
  END IF;
  RAISE NOTICE 'orders_safe_view: % colunas, WHERE por papel (admin, manager, operator, viewer)', qtd;
END
$visto$;

-- A visao de paradas nasce na 009000 (fora do replay do zero); o comentario so
-- entra quando ela existe, e a 017000 grava o comentario definitivo depois desta.
DO $$
BEGIN
  IF to_regclass('public.lalamove_stops_operator_view') IS NOT NULL THEN
    EXECUTE $c$COMMENT ON VIEW public.lalamove_stops_operator_view IS
      'Paradas do pedido para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = false, WHERE por papel e lalamove_stops.contact_phone sem SELECT de tabela.'$c$;
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 2. orders_safe_view: mesmo WHERE por papel das outras visoes
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.orders_safe_view') IS NULL THEN
    RAISE EXCEPTION 'falta a visao orders_safe_view';
  END IF;
END
$$;

ALTER VIEW public.orders_safe_view SET (security_invoker = false);

-- A definicao no ar filtra so admin e gerente; operador e leitor tem a lista de pedidos e
-- precisam das linhas (ver o bloco "1b" abaixo, que reescreve a visao com o WHERE por papel).

COMMENT ON VIEW public.orders_safe_view IS
  'Pedido para as telas sem dado de pessoa inteiro; quem consulta precisa de papel (admin, manager, operator, viewer). Manter security_invoker = false e sem SELECT de tabela.';

-- ---------------------------------------------------------------------------
-- 3. Conferencia final: nenhuma das tres tabelas legivel inteira por quem consulta
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  alvo text;
BEGIN
  FOREACH alvo IN ARRAY ARRAY['drivers', 'lalamove_orders', 'lalamove_stops'] LOOP
    IF has_table_privilege('authenticated', 'public.' || alvo, 'SELECT') THEN
      -- No replay do zero a 20260828000003 faz GRANT ALL ON ALL TABLES e o que a fecha
      -- vem numa migration desta mesma leva (PR irma): fecha aqui e segue.
      RAISE WARNING '% ainda legivel por authenticated: SELECT revogado nesta migration', alvo;
      EXECUTE format('REVOKE SELECT ON public.%I FROM authenticated', alvo);
    END IF;
    IF has_table_privilege('anon', 'public.' || alvo, 'SELECT') THEN
      RAISE EXCEPTION '% continua legivel por anon', alvo;
    END IF;
  END LOOP;
  RAISE NOTICE 'OK: drivers, lalamove_orders e lalamove_stops sem SELECT de tabela para authenticated e anon';
END
$$;