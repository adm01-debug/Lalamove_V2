CREATE OR REPLACE FUNCTION public.navegacao_wizard_funil(_horas integer DEFAULT 168)
 RETURNS TABLE(passo text, iniciaram bigint, concluiram bigint, abandonaram bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  janela integer := greatest(1, least(coalesce(_horas, 168), 2160));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler o funil do wizard' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH recorte AS (
      SELECT n.session_id, n.event, n.via, n.task_id
        FROM public.ui_navigation_events n
       WHERE n.created_at >= now() - make_interval(hours => janela)
         AND (n.event IN ('wizard_step', 'wizard_abandon') OR
              (n.event = 'task_end' AND n.task_id = 'criar_pedido'))
    ),
    concluidas AS (
      SELECT DISTINCT r.session_id
        FROM recorte r
       WHERE r.event = 'task_end'
    )
    SELECT r.via,
           count(DISTINCT r.session_id) FILTER (WHERE r.event = 'wizard_step')::bigint,
           count(DISTINCT r.session_id) FILTER (WHERE r.event = 'wizard_step'
                                                  AND c.session_id IS NOT NULL)::bigint,
           count(DISTINCT r.session_id) FILTER (WHERE r.event = 'wizard_abandon')::bigint
      FROM recorte r
      LEFT JOIN concluidas c ON c.session_id = r.session_id
     WHERE r.event IN ('wizard_step', 'wizard_abandon')
       AND r.via IS NOT NULL
     GROUP BY r.via
     ORDER BY 2 DESC, r.via;
END;
$function$
