-- ============================================================================
-- Etapa 304 — reconciliacao periodica dos pedidos Lalamove (AI-7.1)
--
-- Causa: o job `lalamove_sync` existe e funciona (job-worker/index.ts:244-258
-- chama lalamove-api action=sync), mas NENHUM cron o enfileirava: `cron.job`
-- tinha 21 jobs e `job_queue` nenhum `lalamove_sync`. Se um webhook se perde
-- (assinatura, rede, deploy), o pedido fica com status congelado para sempre —
-- nao ha segunda fonte de verdade que reidrate o estado.
--
-- Duas rotinas, ambas aditivas:
--
--   1. enqueue_lalamove_sync() — a cada 10 min, enfileira UMA varredura de
--      todos os pedidos ativos (lalamove-api action=sync). Prioridade 2, a
--      mesma dos jobs geo: nunca compete com notificacao (3), nunca passa fome.
--      dedup_key por slot de 10 min evita empilhar varreduras iguais.
--
--   2. monitor_stale_active_orders() — pedido ativo sem sinal novo ha mais de
--      1 h: enfileira o sync daquele pedido (dedup por hora) e abre UM alerta
--      INTEGRATION_FAILURE, so se nao existir alerta aberto do mesmo tipo para
--      o mesmo pedido. O "ultimo sinal" e o mais recente entre
--      active_tracking.last_updated e lalamove_orders.updated_at.
--
-- Guarda de recencia (p_lookback, 7 dias): sem ela, o backlog historico de
-- pedidos parados desde agosto geraria dezenas de alertas na primeira rodada.
--
-- Idempotente: unschedule antes de schedule; CREATE OR REPLACE das funcoes.
--
-- REVERTER: SELECT cron.unschedule('lalamove-sync-active');
--           SELECT cron.unschedule('lalamove-stale-order-monitor');
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enqueue_lalamove_sync()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_slot text := to_char(now(), 'YYYYMMDDHH24') ||
                 lpad(((extract(minute FROM now())::int / 10) * 10)::text, 2, '0');
BEGIN
  RETURN public.add_job(
    p_type       => 'lalamove_sync',
    p_payload    => '{}'::jsonb,
    p_priority   => 2,
    p_max_attempts => 2,
    p_dedup_key  => 'lalamove_sync:' || v_slot,
    p_metadata   => jsonb_build_object('source', 'cron', 'slot', v_slot)
  );
END;
$function$;

COMMENT ON FUNCTION public.enqueue_lalamove_sync() IS
  'Enfileira uma varredura lalamove-api action=sync (cron lalamove-sync-active, 10 min).';

CREATE OR REPLACE FUNCTION public.monitor_stale_active_orders(
  p_stale_after interval DEFAULT interval '1 hour',
  p_lookback    interval DEFAULT interval '7 days'
)
RETURNS TABLE(orders_resynced integer, alerts_created integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  r          RECORD;
  v_last     timestamptz;
  v_resync   integer := 0;
  v_alerts   integer := 0;
  v_slot     text := to_char(now(), 'YYYYMMDDHH24');
BEGIN
  FOR r IN
    SELECT o.id,
           o.status,
           o.updated_at,
           t.last_updated
      FROM public.lalamove_orders o
      LEFT JOIN public.active_tracking t
             ON t.order_id = o.id
            AND t.tracking_status = 'ACTIVE'
     WHERE o.status IN ('ON_GOING', 'PICKED_UP', 'MATCHED')
       AND o.updated_at > now() - p_lookback
  LOOP
    v_last := GREATEST(COALESCE(r.last_updated, r.updated_at), r.updated_at);
    CONTINUE WHEN v_last >= now() - p_stale_after;

    PERFORM public.add_job(
      p_type       => 'lalamove_sync',
      p_payload    => jsonb_build_object('orderId', r.id),
      p_priority   => 2,
      p_max_attempts => 2,
      p_dedup_key  => 'lalamove_sync:order:' || r.id::text || ':' || v_slot,
      p_metadata   => jsonb_build_object('source', 'monitor_stale', 'status', r.status)
    );
    v_resync := v_resync + 1;

    IF NOT EXISTS (
      SELECT 1
        FROM public.alerts a
       WHERE a.order_id = r.id
         AND a.type = 'INTEGRATION_FAILURE'
         AND a.is_dismissed = false
    ) THEN
      INSERT INTO public.alerts (type, severity, title, message, order_id, metadata)
      VALUES (
        'INTEGRATION_FAILURE',
        'WARNING',
        'Pedido ativo sem evento do provedor',
        format('Pedido %s segue em %s sem sinal novo desde %s (limite %s).',
               r.id, r.status, to_char(v_last, 'DD/MM/YYYY HH24:MI'), p_stale_after),
        r.id,
        jsonb_build_object(
          'source', 'monitor_stale_active_orders',
          'last_signal_at', v_last,
          'order_status', r.status,
          'threshold', p_stale_after::text
        )
      );
      v_alerts := v_alerts + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_resync, v_alerts;
END;
$function$;

COMMENT ON FUNCTION public.monitor_stale_active_orders(interval, interval) IS
  'Monitor de pedido ativo sem evento do provedor ha mais de 1 h: reenfileira sync e abre alerta (AI-7.1).';

REVOKE EXECUTE ON FUNCTION public.enqueue_lalamove_sync() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.monitor_stale_active_orders(interval, interval) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_lalamove_sync() TO service_role;
GRANT EXECUTE ON FUNCTION public.monitor_stale_active_orders(interval, interval) TO service_role;

DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'lalamove-sync-active') THEN
    PERFORM cron.unschedule('lalamove-sync-active');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'lalamove-stale-order-monitor') THEN
    PERFORM cron.unschedule('lalamove-stale-order-monitor');
  END IF;
END
$do$;

SELECT cron.schedule(
  'lalamove-sync-active',
  '*/10 * * * *',
  $cron$SELECT public.enqueue_lalamove_sync();$cron$
);

SELECT cron.schedule(
  'lalamove-stale-order-monitor',
  '6-56/10 * * * *',
  $cron$SELECT public.monitor_stale_active_orders();$cron$
);

-- Primeira varredura imediata: o cron so rodaria no proximo multiplo de 10.
DO $carga$
BEGIN
  PERFORM public.enqueue_lalamove_sync();
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'lalamove-sync-active: primeira varredura nao enfileirada (%)', SQLERRM;
END
$carga$;