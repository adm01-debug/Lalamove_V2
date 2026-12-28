CREATE OR REPLACE FUNCTION public.get_metricas_de_entrega(p_from timestamp with time zone, p_hoje timestamp with time zone)
 RETURNS json
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  WITH base AS (
    SELECT
      o.status::text       AS status,
      o.vehicle_type::text AS vehicle_type,
      o.created_at,
      CASE WHEN o.status::text = 'COMPLETED' THEN
        floor(extract(epoch FROM o.actual_delivery) * 1000)
          - floor(extract(epoch FROM o.scheduled_at) * 1000)
      END AS duracao_ms
    FROM public.lalamove_orders o
    WHERE o.created_at >= p_from
  )
  SELECT json_build_object(
    'total', count(*),
    'today_total', count(*) FILTER (WHERE created_at >= p_hoje),
    'today_completed', count(*) FILTER (WHERE created_at >= p_hoje AND status = 'COMPLETED'),
    'today_cancelled', count(*) FILTER (WHERE created_at >= p_hoje AND status IN ('CANCELLED', 'REJECTED')),
    -- mesmo corte de src/lib/deliveryDuration.ts: (0, 480) minutos
    'duration_sum_ms', coalesce(sum(duracao_ms) FILTER (WHERE duracao_ms > 0 AND duracao_ms < 28800000), 0),
    'duration_count', count(*) FILTER (WHERE duracao_ms > 0 AND duracao_ms < 28800000),
    'by_status', (
      SELECT coalesce(json_object_agg(s.status, s.n ORDER BY s.primeiro, s.status), '{}'::json)
      FROM (SELECT status, count(*) AS n, min(created_at) AS primeiro FROM base GROUP BY status) s
    ),
    'by_vehicle_type', (
      SELECT coalesce(json_object_agg(v.vehicle_type, v.n ORDER BY v.primeiro, v.vehicle_type), '{}'::json)
      FROM (SELECT vehicle_type, count(*) AS n, min(created_at) AS primeiro FROM base GROUP BY vehicle_type) v
    )
  )
  FROM base;
$function$
