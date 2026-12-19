CREATE OR REPLACE FUNCTION public.get_performance_por_periodo(p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS TABLE(total bigint, completed bigint, cancelled bigint, measured bigint, on_time bigint, avg_duration_minutes numeric, avg_delay_minutes numeric, total_cost numeric, pod_required bigint, pod_received bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  WITH base AS (
    SELECT
      o.status,
      o.total_cost,
      o.delay_minutes,
      o.requires_pod,
      o.pod_received,
      o.actual_delivery,
      o.scheduled_at,
      o.estimated_delivery,
      -- enum order_status em producao: PENDING, MATCHED, PICKED_UP, ON_GOING,
      -- COMPLETED, CANCELLED, REJECTED, EXPIRED. Nao existe DELIVERED/FINISHED.
      (o.actual_delivery IS NOT NULL
        AND o.status = 'COMPLETED')                                                AS entregue,
      -- isCompleted de tipos.ts considera so COMPLETED; as taxas do card de
      -- Performance usam essa definicao, e a pontualidade usa `entregue` acima.
      (o.status = 'COMPLETED')                                                     AS concluido,
      EXTRACT(EPOCH FROM (o.actual_delivery - o.scheduled_at)) / 60.0               AS duracao_min,
      COALESCE(o.estimated_delivery, o.scheduled_at)                               AS prazo
    FROM public.lalamove_orders o
    WHERE o.created_at >= p_from
      AND o.created_at <= p_to
  ),
  marca AS (
    SELECT
      b.*,
      (b.entregue
        AND (b.prazo IS NOT NULL OR b.delay_minutes IS NOT NULL))                 AS mensuravel,
      (b.entregue
        AND CASE
              WHEN b.prazo IS NOT NULL THEN b.actual_delivery <= b.prazo
              ELSE COALESCE(b.delay_minutes, 0) <= 0
            END)                                                                    AS no_prazo
    FROM base b
  )
  SELECT
    COUNT(*)::bigint,
    COUNT(*) FILTER (WHERE concluido)::bigint,
    COUNT(*) FILTER (WHERE status IN ('CANCELLED', 'REJECTED', 'EXPIRED'))::bigint,
    COUNT(*) FILTER (WHERE mensuravel)::bigint,
    COUNT(*) FILTER (WHERE mensuravel AND no_prazo)::bigint,
    CASE WHEN COUNT(*) FILTER (WHERE duracao_min > 0 AND duracao_min < 480) > 0
         THEN ROUND(AVG(duracao_min) FILTER (WHERE duracao_min > 0 AND duracao_min < 480), 0)
         ELSE 0 END,
    CASE WHEN COUNT(*) FILTER (WHERE delay_minutes IS NOT NULL) > 0
         THEN ROUND(AVG(delay_minutes) FILTER (WHERE delay_minutes IS NOT NULL), 0)
         ELSE 0 END,
    ROUND(COALESCE(SUM(total_cost), 0), 2),
    COUNT(*) FILTER (WHERE requires_pod)::bigint,
    COUNT(*) FILTER (WHERE requires_pod AND pod_received)::bigint
  FROM marca;
$function$
