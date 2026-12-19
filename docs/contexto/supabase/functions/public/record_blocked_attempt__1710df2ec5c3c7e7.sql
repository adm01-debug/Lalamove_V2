CREATE OR REPLACE FUNCTION public.record_blocked_attempt(p_ip inet)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF p_ip IS NULL THEN
        RETURN;
    END IF;

    UPDATE public.blocked_ips b
       SET attempts_count  = COALESCE(b.attempts_count, 0) + 1,
           last_attempt_at = now()
     WHERE b.ip_address = p_ip
       AND (b.is_permanent = true
            OR (b.expires_at IS NOT NULL AND b.expires_at > now()));
END;
$function$
