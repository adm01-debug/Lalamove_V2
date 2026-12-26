CREATE OR REPLACE FUNCTION public.navegacao_rotas_sem_visita(_rotas text[], _dias integer DEFAULT 30)
 RETURNS TABLE(rota text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  janela integer := greatest(1, least(coalesce(_dias, 30), 90));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler as rotas sem visita' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT r.rota
      FROM (
        SELECT DISTINCT left(btrim(t.r), 200) AS rota
          FROM unnest(coalesce(_rotas, ARRAY[]::text[])) AS t(r)
         WHERE t.r IS NOT NULL
           AND length(btrim(t.r)) > 0
      ) r
     WHERE NOT EXISTS (
       SELECT 1
         FROM public.ui_navigation_events n
        WHERE n.event = 'route_change'
          AND n.to_path = r.rota
          AND n.created_at >= now() - make_interval(days => janela)
     )
     ORDER BY r.rota;
END;
$function$
