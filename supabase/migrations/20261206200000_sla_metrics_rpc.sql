-- Etapa 216 — agregacao no banco em vez de media no navegador.
--
-- Problema: `useSLAMetrics` baixava TODAS as linhas de `lalamove_orders` do dia e
-- agregava em JavaScript, sem `.range()`. O PostgREST corta no teto `db.max-rows`
-- (1000 no padrao do Supabase) e devolve a fatia sem ordenacao definida: o painel
-- de SLA passava a descrever um pedaco do dia, e o pedaco mudava entre recargas.
--
-- A funcao abaixo devolve, numa linha so, os mesmos numeros que o hook calculava,
-- usando exatamente as mesmas regras das fontes unicas do front:
--   * pontualidade  -> src/lib/onTimeRate.ts
--     entregue = actual_delivery preenchido E status em (COMPLETED, DELIVERED, FINISHED)
--     prazo    = estimated_delivery, senao scheduled_at, senao delay_minutes <= 0
--     denominador = so o mensuravel
--   * duracao       -> src/lib/deliveryDuration.ts
--     (actual_delivery - scheduled_at) em minutos, descartando <= 0 ou >= 480
-- e as agregacoes que antes eram `filter`/`reduce` no navegador.

CREATE OR REPLACE FUNCTION public.get_sla_metrics(
  p_from timestamptz,
  p_now   timestamptz DEFAULT now()
)
RETURNS TABLE (
  total_orders         bigint,
  total_active         bigint,
  on_time              bigint,
  late                 bigint,
  at_risk              bigint,
  measured             bigint,
  avg_delivery_minutes integer,
  fastest_delivery     integer,
  slowest_delivery     integer,
  status_breakdown     jsonb,
  hourly_stats         jsonb
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT o.status,
           o.created_at,
           o.scheduled_at,
           o.actual_delivery,
           o.estimated_delivery,
           o.delay_minutes
      FROM public.lalamove_orders o
     WHERE o.created_at >= p_from
  ),
  -- status do pedido como "entregue" (mesma lista de onTimeRate.ts)
  cls AS (
    SELECT b.*,
           (b.actual_delivery IS NOT NULL
            AND upper(b.status::text) IN ('COMPLETED', 'DELIVERED', 'FINISHED')) AS entregue,
           COALESCE(b.estimated_delivery, b.scheduled_at) AS prazo
      FROM base b
  ),
  pont AS (
    SELECT c.*,
           (c.entregue AND (c.prazo IS NOT NULL OR c.delay_minutes IS NOT NULL)) AS mensuravel,
           CASE
             WHEN c.entregue AND (c.prazo IS NOT NULL OR c.delay_minutes IS NOT NULL) THEN
               CASE
                 WHEN c.prazo IS NULL THEN COALESCE(c.delay_minutes, 0) <= 0
                 ELSE c.actual_delivery <= c.prazo
               END
             ELSE NULL
           END AS no_prazo
      FROM cls c
  ),
  dur AS (
    SELECT p.*,
           CASE
             WHEN p.scheduled_at IS NULL OR p.actual_delivery IS NULL THEN NULL
             WHEN EXTRACT(EPOCH FROM (p.actual_delivery - p.scheduled_at)) / 60.0 <= 0 THEN NULL
             WHEN EXTRACT(EPOCH FROM (p.actual_delivery - p.scheduled_at)) / 60.0 >= 480 THEN NULL
             ELSE EXTRACT(EPOCH FROM (p.actual_delivery - p.scheduled_at)) / 60.0
           END AS minutos
      FROM pont p
  ),
  totais AS (
    SELECT
      COUNT(*)                                                                     AS total_orders,
      COUNT(*) FILTER (WHERE upper(status::text) IN ('ON_GOING', 'PICKED_UP', 'MATCHED')) AS total_active,
      COUNT(*) FILTER (WHERE mensuravel AND no_prazo)                               AS on_time,
      COUNT(*) FILTER (WHERE mensuravel AND NOT no_prazo)                           AS late,
      COUNT(*) FILTER (WHERE mensuravel)                                            AS measured,
      COUNT(*) FILTER (
        WHERE upper(status::text) IN ('ON_GOING', 'PICKED_UP', 'MATCHED')
          AND estimated_delivery IS NOT NULL
          AND estimated_delivery - interval '10 minutes' <= p_now
      )                                                                             AS at_risk,
      round(avg(minutos))::int                                                      AS avg_min,
      round(min(minutos))::int                                                      AS fast_min,
      round(max(minutos))::int                                                      AS slow_min
    FROM dur
  ),
  por_status AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('status', s.status, 'count', s.qtd) ORDER BY s.status), '[]'::jsonb) AS j
      FROM (SELECT status, COUNT(*) AS qtd FROM dur GROUP BY status) s
  ),
  por_hora AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('hour', h.hora, 'completed', h.completed, 'onTime', h.on_time) ORDER BY h.hora), '[]'::jsonb) AS j
      FROM (
        SELECT to_char(date_trunc('hour', d.actual_delivery), 'HH24') || ':00' AS hora,
               COUNT(*)                                                       AS completed,
               COUNT(*) FILTER (WHERE NOT d.mensuravel OR d.no_prazo)         AS on_time
          FROM dur d
         WHERE d.actual_delivery IS NOT NULL
         GROUP BY 1
      ) h
  )
  SELECT t.total_orders, t.total_active, t.on_time, t.late, t.at_risk, t.measured,
         t.avg_min, t.fast_min, t.slow_min, ps.j, ph.j
    FROM totais t
    CROSS JOIN por_status ps
    CROSS JOIN por_hora ph;
$$;

COMMENT ON FUNCTION public.get_sla_metrics(timestamptz, timestamptz) IS
  'Etapa 216: metricas de SLA agregadas no banco. Substitui o download de todas as linhas do dia (teto db.max-rows = 1000) seguido de reduce no navegador.';

REVOKE ALL ON FUNCTION public.get_sla_metrics(timestamptz, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_sla_metrics(timestamptz, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_sla_metrics(timestamptz, timestamptz) TO service_role;