CREATE OR REPLACE FUNCTION public.resolve_alerts_por_titulo(p_alert_type alert_type, p_titles text[], p_since timestamp with time zone, p_resolved_by text DEFAULT 'automation'::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count integer;
BEGIN
  -- `acknowledged_by` e uuid (quem reconheceu); a automacao nao tem usuario,
  -- entao o autor do fechamento vai no metadata.
  WITH fechados AS (
    UPDATE public.alerts a
       SET is_dismissed    = TRUE,
           acknowledged_at = now(),
           metadata        = COALESCE(a.metadata, '{}'::jsonb)
                             || jsonb_build_object(
                                  'auto_resolved', true,
                                  'auto_resolved_by', p_resolved_by,
                                  'auto_resolved_at', now()
                                )
     WHERE a.type = p_alert_type
       AND a.title = ANY(p_titles)
       AND a.is_dismissed = FALSE
       AND a.acknowledged_at IS NULL
       AND COALESCE((a.metadata->>'last_seen_at')::timestamptz, a.created_at) < p_since
    RETURNING 1
  )
  SELECT count(*) INTO v_count FROM fechados;

  IF v_count > 0 THEN
    -- A chave some para o proximo aviso da mesma condicao nunca ser suprimido
    -- pelo estado anterior.
    DELETE FROM public.alert_dedup
     WHERE dedup_key LIKE 'uapi_token_refresh:%';
  END IF;

  RETURN v_count;
END;
$function$
