CREATE OR REPLACE FUNCTION public.check_login_lockout_v2()
 RETURNS TABLE(is_locked boolean, remaining_seconds integer, attempt_count integer, is_ip_blocked boolean, block_reason text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ip inet;
BEGIN
  v_ip := public.login_attempt_ip_from_headers();
  RETURN QUERY SELECT * FROM public.check_login_lockout_v2(NULL::text, v_ip);
END;
$function$
