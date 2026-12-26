CREATE OR REPLACE FUNCTION public.navegacao_visao_geral(_horas integer DEFAULT 24)
 RETURNS TABLE(to_path text, visitas bigint, voltar_app bigint, voltar_navegador bigint, becos_sem_saida bigint, cliques_de_frustracao bigint, ms_mediana_troca double precision, rota_nova boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  janela integer := greatest(1, least(coalesce(_horas, 24), 2160));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler a navegacao' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT b.to_path,
           count(*) FILTER (WHERE b.event = 'route_change')::bigint AS visitas,
           count(*) FILTER (WHERE b.event = 'back_click')::bigint AS voltar_app,
           count(*) FILTER (WHERE b.event = 'browser_back')::bigint AS voltar_navegador,
           count(*) FILTER (WHERE b.event = 'dead_end')::bigint AS becos_sem_saida,
           count(*) FILTER (WHERE b.event = 'rage_click')::bigint AS cliques_de_frustracao,
           percentile_cont(0.50) WITHIN GROUP (ORDER BY b.duration_ms)
             FILTER (WHERE b.event = 'route_change' AND b.duration_ms IS NOT NULL) AS ms_mediana_troca,
           NOT bool_or(b.rota_conhecida) AS rota_nova
      FROM (
        SELECT n.*,
               EXISTS (
                 SELECT 1 FROM public.ui_navigation_events p
                  WHERE p.to_path = n.to_path
                    AND p.created_at < now() - make_interval(hours => janela)
               ) AS rota_conhecida
          FROM public.ui_navigation_events n
         WHERE n.created_at >= now() - make_interval(hours => janela)
           AND n.to_path IS NOT NULL
      ) b
     GROUP BY b.to_path
     ORDER BY visitas DESC, b.to_path
     LIMIT 200;
END;
$function$
