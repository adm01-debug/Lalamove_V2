CREATE OR REPLACE FUNCTION public.monitor_stale_active_orders(p_stale_after interval DEFAULT '01:00:00'::interval, p_lookback interval DEFAULT '7 days'::interval)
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
$function$
