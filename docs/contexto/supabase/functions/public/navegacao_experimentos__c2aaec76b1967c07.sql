CREATE OR REPLACE FUNCTION public.navegacao_experimentos(_dias integer DEFAULT 30)
 RETURNS TABLE(experimento text, variante text, usuarios bigint, sessoes bigint, cliques_no_voltar bigint, cliques_no_fab bigint, tarefas_concluidas bigint, voltar_do_navegador bigint, rage_clicks bigint, cliques_canto_inferior bigint, usuarios_com_fab bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  janela integer := greatest(1, least(coalesce(_dias, 30), 90));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler os experimentos de navegacao' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH base AS (
      SELECT e.user_id, e.session_id, e.event, e.click_grid,
             CASE public.navegacao_indice_experimento(e.user_id, 'back-button-label')
               WHEN 0 THEN 'icone' ELSE 'icone+texto' END AS braco_voltar,
             CASE public.navegacao_indice_experimento(e.user_id, 'fab-mobile')
               WHEN 0 THEN 'com' ELSE 'sem' END AS braco_fab
        FROM public.ui_navigation_events e
       WHERE e.created_at >= now() - make_interval(days => janela)
         AND e.user_id IS NOT NULL
    ),
    por_experimento AS (
      SELECT 'back-button-label'::text AS experimento, braco_voltar AS variante,
             user_id, session_id, event, click_grid
        FROM base
      UNION ALL
      SELECT 'fab-mobile'::text, braco_fab, user_id, session_id, event, click_grid
        FROM base
    )
    SELECT p.experimento,
           p.variante,
           count(DISTINCT p.user_id)::bigint,
           count(DISTINCT (p.user_id, p.session_id))::bigint,
           count(*) FILTER (WHERE p.event = 'back_click')::bigint,
           count(*) FILTER (WHERE p.event = 'fab_click')::bigint,
           count(*) FILTER (WHERE p.event = 'task_end')::bigint,
           count(*) FILTER (WHERE p.event = 'browser_back')::bigint,
           count(*) FILTER (WHERE p.event = 'rage_click')::bigint,
           count(*) FILTER (WHERE p.event = 'click_grid' AND p.click_grid IS NOT NULL
                              AND split_part(p.click_grid, ',', 1)::int >= 16
                              AND split_part(p.click_grid, ',', 2)::int >= 16)::bigint,
           count(DISTINCT p.user_id) FILTER (WHERE p.event = 'fab_click')::bigint
      FROM por_experimento p
     GROUP BY p.experimento, p.variante
     ORDER BY p.experimento, p.variante;
END;
$function$
