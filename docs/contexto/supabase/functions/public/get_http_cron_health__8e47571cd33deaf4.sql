CREATE OR REPLACE FUNCTION public.get_http_cron_health(p_window interval DEFAULT '06:00:00'::interval)
 RETURNS TABLE(status_code integer, timed_out boolean, total bigint, first_seen timestamp with time zone, last_seen timestamp with time zone, last_error_sample text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'net'
AS $function$
DECLARE
  v_oldest timestamptz;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado: requer papel de administrador'
      USING ERRCODE = '42501';
  END IF;

  IF p_window IS NULL OR p_window <= interval '0 seconds' THEN
    RAISE EXCEPTION 'Janela invalida: use um intervalo positivo';
  END IF;

  -- TTL do pg_net: acima de 6h o resultado seria vazio por expiracao da linha,
  -- nao por ausencia de falha.
  IF p_window > interval '6 hours' THEN
    RAISE EXCEPTION 'Janela maxima de 6 horas: o pg_net purga net._http_response antes disso';
  END IF;

  SELECT min(r.created) INTO v_oldest
  FROM net._http_response r
  WHERE r.created > now() - p_window;

  -- Base vazia nao pode ser lida como "tudo certo".
  IF v_oldest IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    r.status_code,
    r.timed_out,
    count(*)::bigint,
    min(r.created),
    max(r.created),
    (array_agg(
       left(coalesce(nullif(r.error_msg, ''), r.content), 200)
       ORDER BY r.created DESC
     ) FILTER (WHERE r.status_code >= 400 OR r.timed_out))[1]
  FROM net._http_response r
  WHERE r.created > now() - p_window
  GROUP BY r.status_code, r.timed_out
  ORDER BY r.status_code NULLS LAST;
END;
$function$
