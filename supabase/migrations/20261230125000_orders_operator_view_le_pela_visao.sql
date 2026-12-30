-- Estado de producao (medido em `pg_class.reloptions`): das quatro visoes de operador,
-- `orders_operator_view` e a unica em `security_invoker = true`. As outras tres
-- (drivers_safe_view, lalamove_stops_operator_view, notification_messages_operator_view)
-- rodam com o dono da view (`security_invoker = false`) e decidem o que mostrar no
-- `WHERE` por papel.
--
-- `lalamove_orders` nao tem SELECT de tabela para `authenticated` (producao:
-- has_table_privilege = false). Com `security_invoker = true`, quem consulta a visao
-- precisa do privilegio na tabela base, e recebe `permission denied for table
-- lalamove_orders`. Medido em banco descartavel com a estrutura de producao, usuario
-- operador logado:
--
--   security_invoker = true   -> ERROR: permission denied for table lalamove_orders
--   security_invoker = false  -> operador: 2 pedidos, telefone `***RESTRITO***`
--                                sem papel: 0 linhas
--                                tabela direta: permission denied
--
-- A visao ja tem o `WHERE` por papel (admin, manager, operator, viewer), entao com o
-- dono da view quem nao tem papel continua lendo 0 linhas. Nenhum GRANT de tabela e
-- dado aqui: a leitura de `lalamove_orders` continua negada para `authenticated`.
--
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/20261230125000_orders_operator_view_le_pela_visao.sql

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
