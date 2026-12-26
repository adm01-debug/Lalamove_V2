CREATE OR REPLACE FUNCTION public.navegacao_tarefas_resumo(_semanas integer DEFAULT 4)
 RETURNS TABLE(task_id text, semana date, amostras bigint, p50 double precision, p90 double precision)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  janela integer := greatest(1, least(coalesce(_semanas, 4), 52));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler as tarefas de navegacao' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT n.task_id,
           date_trunc('week', n.created_at)::date AS semana,
           count(*)::bigint AS amostras,
           percentile_cont(0.50) WITHIN GROUP (ORDER BY n.duration_ms) AS p50,
           percentile_cont(0.90) WITHIN GROUP (ORDER BY n.duration_ms) AS p90
      FROM public.ui_navigation_events n
     WHERE n.event = 'task_end'
       AND n.task_id IS NOT NULL
       AND n.duration_ms IS NOT NULL
       AND n.created_at >= date_trunc('week', now()) - make_interval(weeks => janela - 1)
     GROUP BY n.task_id, date_trunc('week', n.created_at)
     ORDER BY semana DESC, n.task_id;
END;
$function$
