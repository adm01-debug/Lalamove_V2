CREATE OR REPLACE FUNCTION public.hourly_metrics_manager(p_hours integer DEFAULT 24)
 RETURNS TABLE(hour timestamp with time zone, total_orders bigint, completed_orders bigint, avg_value numeric, total_value numeric, cached_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
