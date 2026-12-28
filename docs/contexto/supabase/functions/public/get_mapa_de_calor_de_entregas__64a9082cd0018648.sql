CREATE OR REPLACE FUNCTION public.get_mapa_de_calor_de_entregas(p_from timestamp with time zone)
 RETURNS json
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  WITH base AS (
    SELECT
      o.status::text AS status,
      o.pickup_latitude,
      o.pickup_longitude,
      o.delivery_latitude,
      o.delivery_longitude,
      o.delivery_address,
      row_number() OVER (ORDER BY o.created_at, o.id) AS ordem
    FROM public.lalamove_orders o
    WHERE o.created_at >= p_from
  )
  SELECT json_build_object(
    'total', count(*),
    'completed', count(*) FILTER (WHERE status = 'COMPLETED'),
    'pickups', (
      SELECT coalesce(json_agg(json_build_object('lat', g.lat, 'lng', g.lng, 'count', g.n) ORDER BY g.ordem), '[]'::json)
      FROM (
        SELECT pickup_latitude AS lat, pickup_longitude AS lng, count(*) AS n, min(ordem) AS ordem
        FROM base
        WHERE pickup_latitude <> 0 AND pickup_longitude <> 0
        GROUP BY pickup_latitude, pickup_longitude
      ) g
    ),
    'deliveries', (
      SELECT coalesce(json_agg(json_build_object('lat', g.lat, 'lng', g.lng, 'count', g.n) ORDER BY g.ordem), '[]'::json)
      FROM (
        SELECT delivery_latitude AS lat, delivery_longitude AS lng, count(*) AS n, min(ordem) AS ordem
        FROM base
        WHERE delivery_latitude <> 0 AND delivery_longitude <> 0
        GROUP BY delivery_latitude, delivery_longitude
      ) g
    ),
    'addresses', (
      SELECT coalesce(json_agg(json_build_object('address', a.delivery_address, 'count', a.n) ORDER BY a.ordem), '[]'::json)
      FROM (
        SELECT delivery_address, count(*) AS n, min(ordem) AS ordem
        FROM base
        WHERE delivery_address <> ''
        GROUP BY delivery_address
      ) a
    )
  )
  FROM base;
$function$
