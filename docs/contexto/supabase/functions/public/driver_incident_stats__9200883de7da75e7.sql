CREATE OR REPLACE FUNCTION public.driver_incident_stats(p_driver_id uuid)
 RETURNS TABLE(total bigint, has_critical boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    count(*) AS total,
    coalesce(bool_or(i.severity IN ('CRITICAL', 'HIGH')), false) AS has_critical
  FROM public.driver_incidents i
  WHERE i.driver_id = p_driver_id
    AND i.resolved = false;
$function$
