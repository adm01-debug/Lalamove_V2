CREATE OR REPLACE FUNCTION public.enfileirar_sync_de_pedidos_ativos_antigos(p_mais_antigo_que interval DEFAULT '7 days'::interval, p_limite integer DEFAULT 200)
 RETURNS TABLE(enfileirados integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_slot text := to_char(now(), 'YYYYMMDD');
  v_count integer := 0;
BEGIN
  WITH alvo AS (
    SELECT o.id
      FROM public.lalamove_orders o
     WHERE o.status IN ('ASSIGNING_DRIVER', 'PENDING', 'MATCHED', 'ON_GOING', 'PICKED_UP', 'DELIVERING')
       AND o.lalamove_id IS NOT NULL
       AND o.updated_at <= now() - p_mais_antigo_que
     ORDER BY o.updated_at ASC
     LIMIT p_limite
  ), inseridos AS (
    SELECT public.add_job(
             p_type         => 'lalamove_sync',
             p_payload      => jsonb_build_object('orderId', a.id),
             p_priority     => 3,
             p_max_attempts => 2,
             p_dedup_key    => 'lalamove_sync:backlog404:' || a.id::text || ':' || v_slot,
             p_metadata     => jsonb_build_object('source', 'backlog_404_encerramento')
           ) AS job_id
      FROM alvo a
  )
  SELECT count(*) INTO v_count FROM inseridos WHERE job_id IS NOT NULL;

  RETURN QUERY SELECT v_count;
END;
$function$
