-- Metricas de Entregas e Mapa de Calor baixavam os pedidos para somar no
-- navegador: a estatistica por motorista lia o historico inteiro, e o mapa era
-- cortado sem aviso no teto de 1000 linhas do PostgREST.
--
-- As tres funcoes devolvem so os agregados, com as mesmas regras do front
-- (useDeliveryMetrics.ts e useDeliveryHeatmapData.ts). Sao SECURITY INVOKER: a
-- RLS de lalamove_orders continua decidindo o que cada usuario enxerga. O
-- retorno e um json unico, entao o teto de linhas do PostgREST nao corta nada.
-- Duracoes saem em milissegundos inteiros, a precisao do `Date` do navegador.
--
-- Reverter:
--   DROP FUNCTION IF EXISTS public.get_metricas_de_entrega(timestamptz, timestamptz);
--   DROP FUNCTION IF EXISTS public.get_entregas_por_motorista();
--   DROP FUNCTION IF EXISTS public.get_mapa_de_calor_de_entregas(timestamptz);

CREATE OR REPLACE FUNCTION public.get_metricas_de_entrega(
  p_from timestamptz,
  p_hoje timestamptz
)
RETURNS json
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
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
$$;

CREATE OR REPLACE FUNCTION public.get_entregas_por_motorista()
RETURNS json
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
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
$$;

-- Os pontos saem agrupados pela coordenada exata; o arredondamento em 3 casas
-- (`toFixed`) continua no navegador, para as duas implementacoes darem o mesmo
-- balde.
CREATE OR REPLACE FUNCTION public.get_mapa_de_calor_de_entregas(p_from timestamptz)
RETURNS json
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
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
$$;

COMMENT ON FUNCTION public.get_metricas_de_entrega(timestamptz, timestamptz) IS
  'Cartoes e graficos de Metricas de Entregas agregados no banco (SECURITY INVOKER).';
COMMENT ON FUNCTION public.get_entregas_por_motorista() IS
  'Entregas por motorista sobre todo o historico, agregadas no banco (SECURITY INVOKER).';
COMMENT ON FUNCTION public.get_mapa_de_calor_de_entregas(timestamptz) IS
  'Pontos e regioes do Mapa de Calor agrupados no banco (SECURITY INVOKER).';

REVOKE ALL ON FUNCTION public.get_metricas_de_entrega(timestamptz, timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_entregas_por_motorista() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_mapa_de_calor_de_entregas(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_metricas_de_entrega(timestamptz, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_entregas_por_motorista() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_mapa_de_calor_de_entregas(timestamptz) TO authenticated, service_role;
