CREATE OR REPLACE FUNCTION public.navegacao_heatmap_cliques(_dias integer DEFAULT 30)
 RETURNS TABLE(rota text, viewport text, celula text, cliques bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  janela integer := greatest(1, least(coalesce(_dias, 30), 90));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler o heatmap de cliques' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT n.to_path AS rota,
           left(coalesce(n.viewport, 'desconhecido'), 20) AS viewport,
           n.click_grid AS celula,
           count(*)::bigint AS cliques
      FROM public.ui_navigation_events n
     WHERE n.event = 'click_grid'
       AND n.to_path IS NOT NULL
       AND n.click_grid IS NOT NULL
       AND n.created_at >= now() - make_interval(days => janela)
     GROUP BY n.to_path, left(coalesce(n.viewport, 'desconhecido'), 20), n.click_grid
     ORDER BY cliques DESC
     LIMIT 5000;
END;
$function$
