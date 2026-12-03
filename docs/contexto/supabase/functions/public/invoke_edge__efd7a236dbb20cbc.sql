CREATE OR REPLACE FUNCTION public.invoke_edge(p_fn text, p_body jsonb DEFAULT '{}'::jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_key text;
  v_req bigint;
BEGIN
  IF p_fn IS NULL OR p_fn !~ '^[a-z0-9][a-z0-9-]{1,63}$' THEN
    RAISE EXCEPTION 'invoke_edge: nome de funcao invalido: %', p_fn;
  END IF;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'dispatcher_key' LIMIT 1;

  IF v_key IS NULL THEN
    RAISE WARNING 'invoke_edge(%): vault.dispatcher_key ausente', p_fn;
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := 'https://iecgydonctmabiijadsf.supabase.co/functions/v1/' || p_fn,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', v_key,
      'Authorization', 'Bearer ' || v_key
    ),
    body := COALESCE(p_body, '{}'::jsonb) || jsonb_build_object('time', now()),
    timeout_milliseconds := 25000
  ) INTO v_req;

  RETURN v_req;
END;
$function$
