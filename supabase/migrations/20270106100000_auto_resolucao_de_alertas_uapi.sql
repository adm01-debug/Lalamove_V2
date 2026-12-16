-- Fecha automaticamente os alertas de uma condicao que deixou de existir.
--
-- Sem isso, um alerta de integracao nunca reconhecido vira um registro novo a
-- cada dia (a deduplicacao de `claim_alert_notification` limita a 1 aviso por
-- 24 h por condicao, mas nao impede o acumulo diario). Em 21 dias de sessao
-- UAPI morta a tela chegou a 76 alertas abertos para 4 sintomas do mesmo
-- problema, todos com a mesma acao pendente.
--
-- `marker` e o horario em que a ultima ocorrencia foi vista
-- (metadata.last_seen_at, gravado por bumpOpenAlert). So fecha alertas cuja
-- ultima ocorrencia e ANTERIOR a `p_since`: se o problema voltou depois, o
-- alerta continua aberto.

CREATE OR REPLACE FUNCTION public.resolve_alerts_por_titulo(
  p_alert_type alert_type,
  p_titles     text[],
  p_since      timestamptz,
  p_resolved_by text DEFAULT 'automation'
)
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
$function$;

COMMENT ON FUNCTION public.resolve_alerts_por_titulo(alert_type, text[], timestamptz, text) IS
  'Fecha alertas cuja condicao deixou de ocorrer. Usa metadata.last_seen_at como marcador; sem ele, created_at.';

REVOKE ALL ON FUNCTION public.resolve_alerts_por_titulo(alert_type, text[], timestamptz, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.resolve_alerts_por_titulo(alert_type, text[], timestamptz, text) FROM anon;
REVOKE ALL ON FUNCTION public.resolve_alerts_por_titulo(alert_type, text[], timestamptz, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_alerts_por_titulo(alert_type, text[], timestamptz, text) TO service_role;