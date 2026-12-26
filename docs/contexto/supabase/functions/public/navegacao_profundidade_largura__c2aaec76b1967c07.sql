CREATE OR REPLACE FUNCTION public.navegacao_profundidade_largura(_dias integer DEFAULT 30)
 RETURNS TABLE(papel text, sessoes bigint, rotas_distintas bigint, profundidade_media double precision, profundidade_p50 double precision, profundidade_p90 double precision)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  janela integer := greatest(1, least(coalesce(_dias, 30), 90));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler a profundidade da navegacao' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH papel_do_usuario AS (
      SELECT ur.user_id,
             CASE
               WHEN bool_or(ur.role = 'admin') THEN 'admin'
               WHEN bool_or(ur.role = 'manager') THEN 'manager'
               WHEN bool_or(ur.role = 'operator') THEN 'operator'
               ELSE 'viewer'
             END AS papel
        FROM public.user_roles ur
       WHERE ur.is_active IS NOT FALSE
         AND (ur.expires_at IS NULL OR ur.expires_at > now())
       GROUP BY ur.user_id
    ),
    base AS (
      SELECT coalesce(p.papel, 'sem_papel') AS papel,
             n.user_id,
             coalesce(n.session_id, 'sem-sessao') AS sessao,
             n.to_path
        FROM public.ui_navigation_events n
        LEFT JOIN papel_do_usuario p ON p.user_id = n.user_id
       WHERE n.event = 'route_change'
         AND n.to_path IS NOT NULL
         AND n.created_at >= now() - make_interval(days => janela)
    ),
    por_sessao AS (
      SELECT b.papel,
             b.user_id,
             b.sessao,
             count(*)::double precision AS telas
        FROM base b
       GROUP BY b.papel, b.user_id, b.sessao
    ),
    agregado AS (
      SELECT s.papel,
             count(*)::bigint AS sessoes,
             avg(s.telas) AS profundidade_media,
             percentile_cont(0.50) WITHIN GROUP (ORDER BY s.telas) AS profundidade_p50,
             percentile_cont(0.90) WITHIN GROUP (ORDER BY s.telas) AS profundidade_p90
        FROM por_sessao s
       GROUP BY s.papel
    ),
    largura AS (
      SELECT b.papel,
             count(DISTINCT b.to_path)::bigint AS rotas_distintas
        FROM base b
       GROUP BY b.papel
    )
    SELECT a.papel,
           a.sessoes,
           l.rotas_distintas,
           a.profundidade_media,
           a.profundidade_p50,
           a.profundidade_p90
      FROM agregado a
      JOIN largura l ON l.papel = a.papel
     ORDER BY a.sessoes DESC, a.papel;
END;
$function$
