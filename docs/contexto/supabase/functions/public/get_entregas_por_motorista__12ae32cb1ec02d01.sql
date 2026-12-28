CREATE OR REPLACE FUNCTION public.get_entregas_por_motorista()
 RETURNS json
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  WITH base AS (
    SELECT
      o.driver_id,
      o.status::text AS status,
      CASE WHEN o.status::text = 'COMPLETED' THEN
        floor(extract(epoch FROM o.actual_delivery) * 1000)
          - floor(extract(epoch FROM o.scheduled_at) * 1000)
      END AS duracao_ms
    FROM public.lalamove_orders o
    WHERE o.driver_id IS NOT NULL
  ),
  por_motorista AS (
    SELECT
      driver_id,
      count(*) AS total,
      count(*) FILTER (WHERE status = 'COMPLETED') AS completed,
      count(*) FILTER (WHERE status IN ('CANCELLED', 'REJECTED')) AS cancelled,
      -- corte desta tela: (0, 1440) minutos
      coalesce(sum(duracao_ms) FILTER (WHERE duracao_ms > 0 AND duracao_ms < 86400000), 0) AS duration_sum_ms,
      count(*) FILTER (WHERE duracao_ms > 0 AND duracao_ms < 86400000) AS duration_count
    FROM base
    GROUP BY driver_id
  )
  SELECT coalesce(json_agg(row_to_json(p) ORDER BY p.driver_id), '[]'::json)
  FROM por_motorista p;
$function$
