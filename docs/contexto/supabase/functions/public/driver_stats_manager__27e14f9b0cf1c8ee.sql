CREATE OR REPLACE FUNCTION public.driver_stats_manager(p_metrica text DEFAULT 'total_deliveries'::text, p_limit integer DEFAULT 100)
 RETURNS TABLE(driver_id uuid, driver_name text, phone text, total_deliveries integer, completed_deliveries integer, cancelled_deliveries integer, avg_rating numeric, last_delivery_at timestamp with time zone, cached_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  -- Whitelist da coluna de ordenacao: `p_metrica` vem do chamador e nao pode
  -- virar identificador livre no `format(%I)`.
  v_metrica text := CASE WHEN p_metrica = 'avg_rating' THEN 'avg_rating' ELSE 'total_deliveries' END;
  v_limit   integer := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500);
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  ) THEN
    -- Vazio em vez de erro: o painel trata lista vazia, e um papel sem acesso
    -- nao descobre pelo 403 se ha ou nao motorista cadastrado.
    RETURN;
  END IF;

  RETURN QUERY EXECUTE format(
    'SELECT d.driver_id, d.driver_name, d.phone, d.total_deliveries,
            d.completed_deliveries, d.cancelled_deliveries, d.avg_rating,
            d.last_delivery_at, d.cached_at
       FROM public.driver_stats_cache d
      ORDER BY d.%I DESC NULLS LAST
      LIMIT $1', v_metrica) USING v_limit;
END;
$function$
