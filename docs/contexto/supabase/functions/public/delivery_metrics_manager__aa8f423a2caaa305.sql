CREATE OR REPLACE FUNCTION public.delivery_metrics_manager(p_days integer DEFAULT 30)
 RETURNS TABLE(delivery_date date, total_orders bigint, completed_orders bigint, cancelled_orders bigint, in_progress_orders bigint, total_value numeric, avg_value numeric, cached_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(p_days, 30), 1), 365);
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  ) THEN
    -- Vazio em vez de erro: o painel trata lista vazia e um papel sem acesso nao
    -- descobre pelo 403 se existe dado de faturamento.
    RETURN;
  END IF;

  RETURN QUERY
    SELECT m.delivery_date, m.total_orders, m.completed_orders, m.cancelled_orders,
           m.in_progress_orders, m.total_value, m.avg_value, m.cached_at
      FROM public.delivery_metrics_cache m
     WHERE m.delivery_date >= (current_date - v_days)
     ORDER BY m.delivery_date DESC;
END;
$function$
