CREATE OR REPLACE FUNCTION public.web_vitals_resumo(_horas integer DEFAULT 24)
 RETURNS TABLE(metric text, samples bigint, p50 double precision, p75 double precision, fora_do_bom bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  janela integer := greatest(1, least(coalesce(_horas, 24), 720));
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) THEN
    RAISE EXCEPTION 'sem permissao para ler as web vitals' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT v.metric,
           count(*)::bigint AS samples,
           percentile_cont(0.50) WITHIN GROUP (ORDER BY v.value) AS p50,
           percentile_cont(0.75) WITHIN GROUP (ORDER BY v.value) AS p75,
           count(*) FILTER (WHERE v.rating <> 'good')::bigint AS fora_do_bom
      FROM public.web_vitals v
     WHERE v.created_at >= now() - make_interval(hours => janela)
     GROUP BY v.metric
     ORDER BY v.metric;
END;
$function$
