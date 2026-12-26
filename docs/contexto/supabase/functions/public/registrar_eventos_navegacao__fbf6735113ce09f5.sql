CREATE OR REPLACE FUNCTION public.registrar_eventos_navegacao(_eventos jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  dono uuid := auth.uid();
  inseridos integer;
BEGIN
  IF dono IS NULL THEN
    RAISE EXCEPTION 'sem sessao para registrar navegacao' USING ERRCODE = '42501';
  END IF;
  IF _eventos IS NULL OR jsonb_typeof(_eventos) <> 'array' THEN
    RAISE EXCEPTION 'payload de navegacao deve ser uma lista' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(_eventos) > 50 THEN
    RAISE EXCEPTION 'no maximo 50 eventos por chamada' USING ERRCODE = '22023';
  END IF;

  WITH validos AS (
    SELECT dono AS user_id,
           left(e->>'session_id', 64) AS session_id,
           e->>'event' AS event,
           left(e->>'from_path', 300) AS from_path,
           left(e->>'to_path', 300) AS to_path,
           left(e->>'via', 80) AS via,
           left(e->>'variante', 80) AS variante,
           left(e->>'task_id', 40) AS task_id,
           CASE
             WHEN (e->>'duration_ms') ~ '^[0-9]{1,7}$' THEN (e->>'duration_ms')::integer
           END AS duration_ms,
           left(e->>'viewport', 40) AS viewport,
           CASE
             WHEN e->>'click_grid' ~ '^([0-9]|1[0-9]),([0-9]|1[0-9])$' THEN e->>'click_grid'
           END AS click_grid
      FROM jsonb_array_elements(_eventos) AS e
     WHERE e->>'event' IN (
             'route_change', 'back_click', 'browser_back', 'overlay_open',
             'overlay_close', 'wizard_step', 'wizard_abandon',
             'guard_blocked', 'dead_end', 'rage_click',
             'task_start', 'task_end', 'click_grid', 'fab_click')
  )
  INSERT INTO public.ui_navigation_events
    (user_id, session_id, event, from_path, to_path, via, variante, task_id, duration_ms, viewport, click_grid)
  SELECT user_id, session_id, event, from_path, to_path, via, variante, task_id, duration_ms, viewport, click_grid
    FROM validos;

  GET DIAGNOSTICS inseridos = ROW_COUNT;
  RETURN inseridos;
END;
$function$
