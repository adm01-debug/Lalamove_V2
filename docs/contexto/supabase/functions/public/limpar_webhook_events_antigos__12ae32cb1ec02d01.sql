CREATE OR REPLACE FUNCTION public.limpar_webhook_events_antigos()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_apagados integer := 0;
  v_lote     integer;
BEGIN
  -- Recusas de origem anonima (assinatura ausente/invalida, replay, duplicado):
  -- 90 dias. Os agregados ficam com event_type de diagnostico e `processed`.
  LOOP
    DELETE FROM public.webhook_events
     WHERE id IN (
       SELECT id FROM public.webhook_events
        WHERE event_type IN ('SIGNATURE_MISSING', 'SIGNATURE_INVALID', 'REPLAY_REJECTED', 'DUPLICATE_IGNORED')
          AND received_at < now() - interval '90 days'
        LIMIT 5000
     );
    GET DIAGNOSTICS v_lote = ROW_COUNT;
    v_apagados := v_apagados + v_lote;
    EXIT WHEN v_lote < 5000;
  END LOOP;

  -- Eventos reais da Lalamove: 180 dias.
  LOOP
    DELETE FROM public.webhook_events
     WHERE id IN (
       SELECT id FROM public.webhook_events
        WHERE event_type NOT IN ('SIGNATURE_MISSING', 'SIGNATURE_INVALID', 'REPLAY_REJECTED', 'DUPLICATE_IGNORED')
          AND received_at < now() - interval '180 days'
        LIMIT 5000
     );
    GET DIAGNOSTICS v_lote = ROW_COUNT;
    v_apagados := v_apagados + v_lote;
    EXIT WHEN v_lote < 5000;
  END LOOP;

  RETURN v_apagados;
END;
$function$
