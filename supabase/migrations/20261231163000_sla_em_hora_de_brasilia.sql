-- Painel de SLA: hora de Brasilia e pedido "Em entrega" contado como ativo.
--
-- 1. O banco roda em UTC e o grafico por hora agrupava em UTC: a entrega das 14h
--    aparecia as 17h.
-- 2. `DELIVERING` (motorista com a carga, ver `STATUS_PICKED_UP` em
--    `_shared/order-status-vocabulary.ts`) ficava fora de "ativos" e de "em risco".
--
-- O resto do corpo e o da 20261206200000, sem mudanca. `CREATE OR REPLACE` mantem
-- os privilegios que a funcao ja tem.
--
-- Reverter: reaplicar o CREATE OR REPLACE FUNCTION da 20261206200000.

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
      COUNT(*) FILTER (WHERE upper(status::text) IN ('ON_GOING', 'PICKED_UP', 'DELIVERING', 'MATCHED')) AS total_active,
      COUNT(*) FILTER (WHERE mensuravel AND no_prazo)                               AS on_time,
      COUNT(*) FILTER (WHERE mensuravel AND NOT no_prazo)                           AS late,
      COUNT(*) FILTER (WHERE mensuravel)                                            AS measured,
      COUNT(*) FILTER (
        WHERE upper(status::text) IN ('ON_GOING', 'PICKED_UP', 'DELIVERING', 'MATCHED')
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
        SELECT to_char(d.actual_delivery AT TIME ZONE 'America/Sao_Paulo', 'HH24') || ':00' AS hora,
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
