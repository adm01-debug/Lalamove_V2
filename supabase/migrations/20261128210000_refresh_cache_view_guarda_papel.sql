-- ============================================================================
-- refresh_cache_view: exige papel manager/admin quando ha usuario (M-005)
-- ----------------------------------------------------------------------------
-- 20261123150000:116 concedia EXECUTE a TODO `authenticated` e o corpo (:58-114)
-- nao tinha nenhum guard. A funcao e SECURITY DEFINER (:64) e executa
-- `REFRESH MATERIALIZED VIEW CONCURRENTLY` (20261123150000:94) nas 3 views
-- pesadas: um perfil somente-leitura podia recalcular quantas vezes quisesse e
-- consumir CPU do banco sem aparecer como erro.
--
-- Padrao do repo para RPC privilegiada e o guard interno (mcp_introspect,
-- 20260813125422:67-70: RAISE 42501 quando o papel nao serve).
--
-- CUIDADO: `auth.uid() IS NOT NULL` NAO e opcional. O cron
-- (20261123110000_cron_refresh_cache_views.sql:22-25) chama
-- `SELECT public.refresh_cache_view();` pelo pg_cron, sem JWT — com um guard
-- `NOT has_role(auth.uid(),'admin')` puro, auth.uid() e NULL, has_role devolve
-- false e o refresh horario passa a falhar, deixando o painel com dado velho sem
-- avisar.
--
-- CREATE OR REPLACE com a MESMA assinatura (text, text) e os mesmos defaults:
-- 20261123150000:56 ja teve que dropar a sobrecarga (text) para nao deixar duas
-- ambiguas, e repetir isso quebra o cron.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.refresh_cache_view(
  p_view_name text DEFAULT NULL,
  p_triggered_by text DEFAULT 'system'
)
RETURNS TABLE(view_refreshed text, duration_ms integer, row_count bigint, status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_name TEXT;
  v_start TIMESTAMPTZ;
  v_dur INTEGER;
  v_count BIGINT;
  v_log_id UUID;
BEGIN
  -- Guard de papel (M-005): a funcao e SECURITY DEFINER e roda REFRESH
  -- MATERIALIZED VIEW CONCURRENTLY nas 3 views pesadas — qualquer autenticado
  -- podia martelar o botao e derrubar a performance do banco.
  -- `auth.uid() IS NOT NULL` preserva o cron (pg_cron roda sem JWT) e o
  -- service_role; manager/admin continuam podendo porque a tela
  -- /cache-monitoring exige papel manager (src/App.tsx:172) e o botao manual
  -- chama esta RPC direto com a sessao do usuario (useCacheViews.ts:137).
  IF auth.uid() IS NOT NULL
     AND NOT (public.has_role(auth.uid(), 'manager'::public.app_role)
              OR public.has_role(auth.uid(), 'admin'::public.app_role)) THEN
    RAISE EXCEPTION 'Acesso negado: refresh de cache requer papel manager ou admin'
      USING ERRCODE = '42501';
  END IF;

  IF p_view_name IS NULL THEN
    FOR v_name IN SELECT unnest(ARRAY['driver_stats_cache','delivery_metrics_cache','hourly_metrics_cache'])
    LOOP
      RETURN QUERY SELECT * FROM public.refresh_cache_view(v_name, p_triggered_by);
    END LOOP;
    RETURN;
  END IF;

  IF p_view_name NOT IN ('driver_stats_cache','delivery_metrics_cache','hourly_metrics_cache') THEN
    RETURN QUERY SELECT p_view_name, NULL::INTEGER, NULL::BIGINT, 'failed'::TEXT;
    RETURN;
  END IF;

  INSERT INTO public.cache_refresh_log (view_name, status, triggered_by)
  VALUES (p_view_name, 'running', p_triggered_by)
  RETURNING id INTO v_log_id;

  v_start := clock_timestamp();
  BEGIN
    EXECUTE format('REFRESH MATERIALIZED VIEW CONCURRENTLY %I', p_view_name);
    v_dur := EXTRACT(MILLISECONDS FROM clock_timestamp() - v_start)::INTEGER;
    EXECUTE format('SELECT COUNT(*) FROM %I', p_view_name) INTO v_count;

    UPDATE public.cache_refresh_log
       SET refresh_completed_at = clock_timestamp(),
           refresh_duration_ms = v_dur,
           row_count = v_count,
           status = 'success'
     WHERE id = v_log_id;

    RETURN QUERY SELECT p_view_name, v_dur, v_count, 'success'::TEXT;
  EXCEPTION WHEN OTHERS THEN
    UPDATE public.cache_refresh_log
       SET refresh_completed_at = clock_timestamp(),
           status = 'failed',
           error_message = SQLERRM
     WHERE id = v_log_id;
    RETURN QUERY SELECT p_view_name, NULL::INTEGER, NULL::BIGINT, 'failed'::TEXT;
  END;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.refresh_cache_view(text, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.refresh_cache_view(text, text) FROM PUBLIC, anon;

COMMENT ON FUNCTION public.refresh_cache_view(text, text) IS 'Atualiza uma materialized view de cache (ou todas) e registra em cache_refresh_log. Requer manager/admin quando ha usuario; o cron (sem JWT) segue livre.';
