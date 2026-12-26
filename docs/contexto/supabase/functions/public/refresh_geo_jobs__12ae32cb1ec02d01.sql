CREATE OR REPLACE FUNCTION public.refresh_geo_jobs()
 RETURNS TABLE(eta_jobs integer, route_jobs integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r             RECORD;
  v_eta         integer := 0;
  v_route       integer := 0;
  v_refresh_s   integer;
  v_slot        text;
BEGIN
  -- Item 151: janela de refresh vem de `geo_settings.matrix.config`. Ausente ou
  -- acima de 60 s => mantem o bloco de 5 min do comportamento anterior.
  SELECT COALESCE(
           NULLIF(regexp_replace(COALESCE(config ->> 'refresh_seconds', ''), '\D', '', 'g'), '')::integer,
           300)
    INTO v_refresh_s
    FROM geo_settings
   WHERE function = 'matrix';

  IF COALESCE(v_refresh_s, 300) <= 60 THEN
    v_slot := to_char(now(), 'YYYYMMDDHH24MI');
  ELSE
    v_slot := to_char(now(), 'YYYYMMDDHH24') || lpad((extract(minute FROM now())::int / 5 * 5)::text, 2, '0');
  END IF;

  -- Etapa 219: prioridade 2 (abaixo das notificacoes, que sao 3).
  FOR r IN
    SELECT t.id
      FROM active_tracking t
     WHERE t.tracking_status = 'ACTIVE'
       AND t.current_latitude IS NOT NULL
       AND t.current_longitude IS NOT NULL
       AND t.last_updated > now() - interval '2 hours'
  LOOP
    IF add_job(
         p_type       => 'eta_refresh',
         p_payload    => jsonb_build_object('trackingId', r.id),
         p_priority   => 2,
         p_max_attempts => 2,
         p_dedup_key  => 'eta:' || r.id::text || ':' || v_slot
       ) IS NOT NULL THEN
      v_eta := v_eta + 1;
    END IF;
  END LOOP;

  FOR r IN
    SELECT t.id
      FROM active_tracking t
     WHERE t.tracking_status = 'ACTIVE'
       AND t.current_latitude IS NOT NULL
       AND t.current_longitude IS NOT NULL
       AND (
             t.expected_route IS NULL
          OR t.route_computed_at IS NULL
          OR t.route_computed_at < now() - interval '30 minutes'
          OR COALESCE(t.off_route_cycles, 0) >= 2
           )
       AND (t.route_computed_at IS NULL OR t.route_computed_at < now() - interval '5 minutes')
  LOOP
    IF add_job(
         p_type       => 'route_plan',
         p_payload    => jsonb_build_object('trackingId', r.id),
         p_priority   => 2,
         p_max_attempts => 2,
         p_dedup_key  => 'route:' || r.id::text || ':' || v_slot
       ) IS NOT NULL THEN
      v_route := v_route + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_eta, v_route;
END;
$function$
