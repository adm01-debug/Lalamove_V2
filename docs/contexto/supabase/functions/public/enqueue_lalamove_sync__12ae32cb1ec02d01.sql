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
$function$
