-- Etapa 170 (A-060): os crons que chamam edge functions sao disparo cego.
--
-- pg_net e assincrono: net.http_post devolve um id e enfileira; o status real da
-- chamada so existe em net._http_response. Nada persistia o request_id e nada
-- fazia o join depois, entao o pg_cron gravava 'succeeded' apenas porque o
-- despacho funcionou. Medido em producao em 03/12/2026: escalate-unacknowledged-alerts
-- recebeu 500 {"error":"Failed to load pending escalations"} as 22:30 e
-- cron.job_run_details nao registrou nenhuma falha.
--
-- get_http_cron_health expoe essa camada para o painel de System Health.
-- O pg_net apaga net._http_response depois de algumas horas (TTL padrao ~6h);
-- por isso a funcao recusa janela maior que 6h em vez de devolver "zero falhas"
-- por falta de linha, e avisa quando a janela comeca antes do que ainda existe.

CREATE OR REPLACE FUNCTION public.get_http_cron_health(p_window interval DEFAULT '6 hours')
RETURNS TABLE(
  status_code       integer,
  timed_out         boolean,
  total             bigint,
  first_seen        timestamptz,
  last_seen         timestamptz,
  last_error_sample text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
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
$function$;

COMMENT ON FUNCTION public.get_http_cron_health(interval) IS
  'A-060 / etapa 170: status real das chamadas disparadas por cron via pg_net. Janela maxima 6h (TTL do pg_net). Retorna vazio quando nada foi registrado.';

REVOKE ALL ON FUNCTION public.get_http_cron_health(interval) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_http_cron_health(interval) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_http_cron_health(interval) TO service_role;