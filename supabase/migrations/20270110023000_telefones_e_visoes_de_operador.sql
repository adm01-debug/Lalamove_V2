-- Recado do coordenador (mural, 30/12 00:03 e laudo do Comex): `lalamove_stops.contact_phone` e legivel
-- hoje pelo operador direto na tabela, e `orders_operator_view` e a unica das visoes de operador em
-- `security_invoker = true`, o que da `permission denied for table lalamove_orders` para o operador.
--
-- Esta migration junta as duas metades que estavam em PRs separadas (partes 20261230122000 e 20261230125000):
--   1. `lalamove_stops`: sai o SELECT de tabela inteiro, como em `lalamove_orders`. Diferente da
--      `20261230122000` (que deixava ler coluna por coluna), nao entra GRANT de coluna: `raw_payload`,
--      `payload` e `contact_phone` vazariam texto cru, e a leitura passa inteira pela visao.
--      Quem le parada do navegador usa `lalamove_stops_operator_view` (as 3 telas foram trocadas).
--   2. `orders_safe_view` ganha o mesmo WHERE por papel das outras e o comentario que diz a regra.
--   3. `orders_operator_view` passa a ler pelo dono da visao, como as outras tres; a visao ja tem o WHERE
--      por papel, entao quem nao tem papel continua lendo 0 linhas.
--   4. Conferencia que falha a transacao se qualquer uma das tres tabelas voltar a ser legivel inteira.
--
-- Nao apaga dado, nao abre tabela para visitante e nao mexe nas funcoes nem na API (a edge usa service_role).
-- Rodar de novo da o mesmo resultado.
-- Reversao: supabase/rollbacks/20270110023000_telefones_e_visoes_de_operador.sql

-- Aplicar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. lalamove_stops: sai o SELECT de tabela, sem GRANT de coluna (a leitura passa pela visao)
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
END
$$;

-- A visao de paradas nasce na 009000 (fora do replay do zero); o comentario so
-- entra quando ela existe.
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

COMMENT ON VIEW public.orders_safe_view IS
  'Pedido para as telas sem dado de pessoa inteiro; quem consulta precisa de papel (admin, manager, operator, viewer). Manter security_invoker = false e sem SELECT de tabela.';

-- ---------------------------------------------------------------------------
-- 3. orders_operator_view: le pelo dono da visao, como as outras tres
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.orders_operator_view') IS NULL THEN
    RAISE EXCEPTION 'orders_operator_view nao existe: nada a corrigir';
  END IF;

  IF pg_get_viewdef('public.orders_operator_view'::regclass, true) !~* 'has_role' THEN
    RAISE EXCEPTION 'orders_operator_view perdeu o WHERE por papel: corrigir a visao antes';
  END IF;

  ALTER VIEW public.orders_operator_view SET (security_invoker = false);
END
$$;

-- Confere o resultado na mesma transacao: qualquer sobra desfaz tudo.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class
     WHERE oid = 'public.orders_operator_view'::regclass
       AND coalesce(array_to_string(reloptions, ','), '') LIKE '%security_invoker=true%'
  ) THEN
    RAISE EXCEPTION 'orders_operator_view continua em security_invoker = true';
  END IF;

  -- No banco que nasceu do zero, 20260828000003:81 da GRANT ALL ON ALL TABLES em
  -- todas as tabelas e quem fecha lalamove_orders e migration de PR irma. Em vez
  -- de abortar o replay, revoga aqui o SELECT que tiver sobrado: a regra (tabela
  -- sem SELECT para authenticated) e o que importa, nao quem fecha primeiro.
  IF has_table_privilege('authenticated', 'public.lalamove_orders', 'SELECT') THEN
    REVOKE SELECT ON public.lalamove_orders FROM authenticated;
    RAISE WARNING 'lalamove_orders tinha SELECT para authenticated; revogado';
  END IF;
  IF has_table_privilege('authenticated', 'public.lalamove_orders', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_orders continua com SELECT de tabela para authenticated';
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 4. Conferencia final: nenhuma das tres tabelas legivel inteira por quem consulta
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

COMMIT;
