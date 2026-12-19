-- Advisor `materialized_view_in_api`: `delivery_metrics_cache` e
-- `hourly_metrics_cache` tem SELECT para o papel `authenticated` inteiro
-- (20261122090000_cache_system_backend.sql:169-170). Materialized view nao aceita
-- policy de RLS, entao qualquer usuario logado -- inclusive `viewer` -- le
-- agregado de faturamento pelo PostgREST (`GET /rest/v1/delivery_metrics_cache`).
--
-- Mesmo padrao ja aplicado a `driver_stats_cache` (item 176, etapa anterior):
-- a leitura passa a vir de RPC SECURITY DEFINER com checagem de papel
-- (`driver_stats_manager` em 20261228092000 + revoke em 20261228092100), e o
-- grant da MV e fechado depois que o front ja usa a RPC.
--
-- Quem consome: somente /cache-monitoring (rota `manager`, src/App.tsx:201) por
-- meio de `useDeliveryMetricsCache`/`useHourlyMetricsCache`. `cache_status`,
-- `cache_view_count` e `refresh_cache_view` sao SECURITY DEFINER/owner postgres
-- e nao dependem do grant de authenticated. O cron de refresh roda como postgres.
--
-- Mesmo retorno das consultas que o front fazia (PostgREST, colunas na ordem da
-- MV), com os filtros de janela aplicados no banco.

BEGIN;

CREATE OR REPLACE FUNCTION public.delivery_metrics_manager(p_days integer DEFAULT 30)
RETURNS TABLE (
  delivery_date        date,
  total_orders         bigint,
  completed_orders     bigint,
  cancelled_orders     bigint,
  in_progress_orders   bigint,
  total_value          numeric,
  avg_value            numeric,
  cached_at            timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(p_days, 30), 1), 365);
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  ) THEN
    -- Vazio em vez de erro: o painel trata lista vazia e um papel sem acesso nao
    -- descobre pelo 403 se existe dado de faturamento.
    RETURN;
  END IF;

  RETURN QUERY
    SELECT m.delivery_date, m.total_orders, m.completed_orders, m.cancelled_orders,
           m.in_progress_orders, m.total_value, m.avg_value, m.cached_at
      FROM public.delivery_metrics_cache m
     WHERE m.delivery_date >= (current_date - v_days)
     ORDER BY m.delivery_date DESC;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.hourly_metrics_manager(p_hours integer DEFAULT 24)
RETURNS TABLE (
  hour              timestamptz,
  total_orders      bigint,
  completed_orders  bigint,
  avg_value         numeric,
  total_value       numeric,
  cached_at         timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_hours integer := LEAST(GREATEST(COALESCE(p_hours, 24), 1), 720);
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT m.hour, m.total_orders, m.completed_orders, m.avg_value, m.total_value, m.cached_at
      FROM public.hourly_metrics_cache m
     WHERE m.hour >= (date_trunc('hour', now()) - make_interval(hours => v_hours::int))
     ORDER BY m.hour DESC;
END;
$fn$;

COMMENT ON FUNCTION public.delivery_metrics_manager(integer) IS
  'Painel de cache (/cache-monitoring): metricas diarias de entrega. So responde a manager/admin. Substitui a leitura direta de delivery_metrics_cache pelo front.';
COMMENT ON FUNCTION public.hourly_metrics_manager(integer) IS
  'Painel de cache (/cache-monitoring): metricas horarias de entrega. So responde a manager/admin. Substitui a leitura direta de hourly_metrics_cache pelo front.';

REVOKE ALL ON FUNCTION public.delivery_metrics_manager(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delivery_metrics_manager(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delivery_metrics_manager(integer) TO service_role;

REVOKE ALL ON FUNCTION public.hourly_metrics_manager(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hourly_metrics_manager(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hourly_metrics_manager(integer) TO service_role;

-- Fecha as MVs: nem o papel `authenticated`, nem `anon`, nem PUBLIC.
REVOKE ALL ON TABLE public.delivery_metrics_cache FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.delivery_metrics_cache TO service_role;
REVOKE ALL ON TABLE public.hourly_metrics_cache FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.hourly_metrics_cache TO service_role;

DO $$
DECLARE
  v_exposto text;
BEGIN
  IF has_table_privilege('authenticated', 'public.delivery_metrics_cache', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated ainda le delivery_metrics_cache';
  END IF;
  IF has_table_privilege('anon', 'public.delivery_metrics_cache', 'SELECT') THEN
    RAISE EXCEPTION 'anon ainda le delivery_metrics_cache';
  END IF;
  IF has_table_privilege('authenticated', 'public.hourly_metrics_cache', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated ainda le hourly_metrics_cache';
  END IF;
  IF has_table_privilege('anon', 'public.hourly_metrics_cache', 'SELECT') THEN
    RAISE EXCEPTION 'anon ainda le hourly_metrics_cache';
  END IF;

  IF NOT has_table_privilege('service_role', 'public.delivery_metrics_cache', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.hourly_metrics_cache', 'SELECT') THEN
    RAISE EXCEPTION 'service_role perdeu select nas MVs de metricas';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.delivery_metrics_manager(integer)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.hourly_metrics_manager(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated perdeu as RPCs do painel de cache';
  END IF;

  IF has_function_privilege('anon', 'public.delivery_metrics_manager(integer)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.hourly_metrics_manager(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon nao pode executar as RPCs do painel de cache';
  END IF;

  -- Quem le as MVs por dentro precisa continuar SECURITY DEFINER.
  SELECT string_agg(p.proname, ', ') INTO v_exposto
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname IN ('refresh_cache_view', 'cache_view_count', 'delivery_metrics_manager', 'hourly_metrics_manager')
     AND NOT p.prosecdef;

  IF v_exposto IS NOT NULL THEN
    RAISE EXCEPTION 'funcao que le a MV deixou de ser security definer: %', v_exposto;
  END IF;
END $$;

COMMIT;
