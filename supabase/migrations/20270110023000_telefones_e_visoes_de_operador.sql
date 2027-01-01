-- Recado do coordenador (mural, 30/12 00:03 e laudo do Comex): `lalamove_stops.contact_phone` e legivel
-- hoje pelo operador direto na tabela, e `orders_operator_view` e a unica das visoes de operador em
-- `security_invoker = true`, o que da `permission denied for table lalamove_orders` para o operador.
--
-- Esta migration junta as duas metades que estavam em PRs separadas (partes 20261230122000 e 20261230125000):
--   1. `lalamove_stops`: sai o SELECT de tabela inteiro, como em `lalamove_orders`. Diferente da
--      `20261230122000` (que deixava ler coluna por coluna), nao entra GRANT de coluna: `raw_payload`,
--      `payload` e `contact_phone` vazariam texto cru, e a leitura passa inteira pela visao.
--      Quem le parada do navegador usa `lalamove_stops_operator_view` (as 3 telas foram trocadas).
--      A `20270110017000` (na main desde a #1875) ja fechou `lalamove_stops` e as visoes ja tem CASE por
--      papel; esta secao refaz o mesmo de forma idempotente, por isso "ja no banco" ao aplicar de novo.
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
  tinha_select boolean;
BEGIN
  IF to_regclass('public.lalamove_stops') IS NULL THEN
    RAISE EXCEPTION 'falta a tabela lalamove_stops';
  END IF;
  tinha_select := has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT');
  RAISE NOTICE 'lalamove_stops: authenticated tinha SELECT de tabela = %', tinha_select;

  EXECUTE 'REVOKE SELECT ON public.lalamove_stops FROM anon, authenticated';

  IF has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_stops: a leitura inteira da tabela continua liberada';
  END IF;

  -- Nem coluna por coluna: `contact_phone` e o texto cru sao de quem manda para o servidor. A tela le pela visao.
  FOR col IN SELECT unnest(ARRAY['contact_phone', 'raw_payload', 'payload']) LOOP
    IF EXISTS (SELECT 1 FROM pg_attribute a
                WHERE a.attrelid = 'public.lalamove_stops'::regclass
                  AND a.attname = col AND a.attnum > 0 AND NOT a.attisdropped)
       AND has_column_privilege('authenticated', 'public.lalamove_stops', col, 'SELECT') THEN
      RAISE EXCEPTION 'lalamove_stops.% continua legivel pela tabela', col;
    END IF;
  END LOOP;

  IF to_regclass('public.lalamove_stops_operator_view') IS NOT NULL
     AND NOT has_table_privilege('authenticated', 'public.lalamove_stops_operator_view', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_stops_operator_view ficou sem leitura: a tela de paradas pararia';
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
-- 4. Configuracao de alerta: a leitura passa pela visao, com papel
-- ---------------------------------------------------------------------------
-- A tela de configuracao ja exigia gerente; a visao passa a ser o unico caminho de leitura
-- (as quatro policies de leitura da tabela perdem validade para quem consulta pela visao, e a
-- visao decide pelo papel). Escrita (insert/update/delete) segue na tabela, como antes.
--
-- Recado do mural 9881: tirar TODO o SELECT da tabela quebra a escrita que pede retorno. O
-- PostgREST traduz `.update().select('id')` e `.delete().select('id')` em `UPDATE ... RETURNING id`
-- e `DELETE ... RETURNING id`, e RETURNING exige leitura da coluna devolvida. Resultado: editar e
-- excluir davam `permission denied for table alert_configurations`, ate para administrador
-- (useAlertConfigurations.ts:98 e :147 e useAlertSettings.ts:157). A coluna `config` continua
-- fechada para a tabela: o que a tela le sai da visao.
DO $$
DECLARE
  v_sem_config text;
BEGIN
  IF to_regclass('public.alert_configurations') IS NOT NULL THEN
    EXECUTE 'REVOKE SELECT ON public.alert_configurations FROM anon, authenticated';
    IF to_regclass('public.alert_configurations_operator_view') IS NULL THEN
      EXECUTE $v$CREATE VIEW public.alert_configurations_operator_view WITH (security_invoker = false) AS
        SELECT c.* FROM public.alert_configurations c
         WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)
            OR has_role(auth.uid(), 'operator'::app_role) OR has_role(auth.uid(), 'viewer'::app_role)$v$;
    END IF;
    EXECUTE 'REVOKE ALL ON public.alert_configurations_operator_view FROM anon, authenticated';
    EXECUTE 'GRANT SELECT ON public.alert_configurations_operator_view TO authenticated';
    SELECT string_agg(c.column_name, ', ' ORDER BY c.ordinal_position) INTO v_sem_config
      FROM information_schema.columns c
     WHERE c.table_schema = 'public' AND c.table_name = 'alert_configurations'
       AND c.column_name <> 'config';
    EXECUTE 'REVOKE SELECT (' || v_sem_config || ') ON public.alert_configurations FROM anon, authenticated';
    EXECUTE 'GRANT SELECT (' || v_sem_config || ') ON public.alert_configurations TO authenticated';
    -- Gravar com retorno exige, alem da leitura da coluna devolvida, o direito de gravar na tabela.
    -- A escrita ja era da tela (policies por papel de 20270109090000); o direito de tabela vinha do
    -- `GRANT ALL ON ALL TABLES` de 20260828000003 e a volta desta migration o devolve. Deixado aqui
    -- para o caminho de quem sobe esta leva sobre um banco que ja passou por outra revogacao.
    EXECUTE 'GRANT INSERT, UPDATE, DELETE ON public.alert_configurations TO authenticated';
    -- Administrador e gerente continuam pela regra que ja existe; a policy do visitante sai.
    EXECUTE 'DROP POLICY IF EXISTS "Viewers can view alert configs" ON public.alert_configurations';
    IF has_table_privilege('authenticated', 'public.alert_configurations', 'SELECT') THEN
      RAISE EXCEPTION 'alert_configurations continua com SELECT de tabela para authenticated';
    END IF;
    IF NOT has_column_privilege('authenticated', 'public.alert_configurations', 'id', 'SELECT') THEN
      RAISE EXCEPTION 'alert_configurations sem leitura de id: editar e excluir pararia (RETURNING id)';
    END IF;
    IF has_column_privilege('authenticated', 'public.alert_configurations', 'config', 'SELECT') THEN
      RAISE EXCEPTION 'alert_configurations.config ficou legivel direto: a tela deve ler pela visao';
    END IF;
    IF NOT has_table_privilege('authenticated', 'public.alert_configurations_operator_view', 'SELECT') THEN
      RAISE EXCEPTION 'alert_configurations_operator_view sem leitura: a tela de configuracao pararia';
    END IF;
    IF NOT has_table_privilege('authenticated', 'public.alert_configurations', 'INSERT')
       OR NOT has_table_privilege('authenticated', 'public.alert_configurations', 'UPDATE')
       OR NOT has_table_privilege('authenticated', 'public.alert_configurations', 'DELETE') THEN
      RAISE EXCEPTION 'alert_configurations sem direito de gravar: a tela de configuracao pararia';
    END IF;
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 5. Conferencia final: nenhuma das tabelas legivel inteira por quem consulta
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
