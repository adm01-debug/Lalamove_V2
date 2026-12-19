CREATE OR REPLACE FUNCTION public.upsert_runtime_error(p_error_id text, p_error_name text, p_error_message text, p_fingerprint text, p_source text DEFAULT NULL::text, p_severity text DEFAULT NULL::text, p_stack_trace text DEFAULT NULL::text, p_component_stack text DEFAULT NULL::text, p_url text DEFAULT NULL::text, p_user_agent text DEFAULT NULL::text, p_app_version text DEFAULT NULL::text, p_metadata jsonb DEFAULT NULL::jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid  uuid := auth.uid();
  v_rows integer;
BEGIN
  -- Sem sessao nao ha autor; a policy de INSERT tambem exige auth.uid().
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'upsert_runtime_error: sem sessao' USING ERRCODE = '42501';
  END IF;

  UPDATE public.runtime_error_logs r
     SET occurrence_count = r.occurrence_count + 1,
         last_seen_at     = now(),
         url              = coalesce(p_url, r.url),
         user_agent       = coalesce(p_user_agent, r.user_agent)
   WHERE r.fingerprint = p_fingerprint
     AND r.resolved IS NOT TRUE;
  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows = 0 THEN
    INSERT INTO public.runtime_error_logs (
      error_id, error_name, error_message, stack_trace, component_stack,
      source, severity, url, user_agent, user_id, app_version,
      fingerprint, occurrence_count, first_seen_at, last_seen_at, metadata
    ) VALUES (
      p_error_id, p_error_name, p_error_message, p_stack_trace, p_component_stack,
      p_source, p_severity, p_url, p_user_agent, v_uid, p_app_version,
      p_fingerprint, 1, now(), now(), p_metadata
    );
  END IF;

  RETURN v_rows;
END;
$function$
