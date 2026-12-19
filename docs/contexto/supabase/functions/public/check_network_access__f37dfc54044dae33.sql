CREATE OR REPLACE FUNCTION public.check_network_access(p_ip inet DEFAULT NULL::inet, p_country text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_whitelist_ativa BOOLEAN;
    v_ip_ok           BOOLEAN;
    v_pais_bloqueado  BOOLEAN;
    v_motivo_bloqueio TEXT;
BEGIN
    -- 1) Bloqueio explicito de IP: vence tudo (e o botao "Bloquear IP" da tela).
    IF p_ip IS NULL THEN
        v_motivo_bloqueio := NULL;
    ELSE
        SELECT b.reason
          INTO v_motivo_bloqueio
          FROM public.blocked_ips b
         WHERE b.ip_address = p_ip
           AND (b.is_permanent = true
                OR (b.expires_at IS NOT NULL AND b.expires_at > now()))
         ORDER BY b.is_permanent DESC, b.blocked_at DESC NULLS LAST
         LIMIT 1;
    END IF;

    -- 2) Whitelist de IP: so vale se existir pelo menos uma entrada ativa.
    SELECT EXISTS (SELECT 1 FROM public.ip_whitelist WHERE is_active = true)
      INTO v_whitelist_ativa;

    IF NOT v_whitelist_ativa THEN
        v_ip_ok := true;
    ELSIF p_ip IS NULL THEN
        -- Com lista preenchida, chamada sem IP identificavel nao passa: senao
        -- bastava omitir o cabecalho para furar a whitelist.
        v_ip_ok := false;
    ELSE
        v_ip_ok := public.is_ip_whitelisted(p_ip);
    END IF;

    -- 3) Bloqueio geografico: pais listado, vigente.
    IF p_country IS NULL OR length(trim(p_country)) = 0 THEN
        v_pais_bloqueado := false;
    ELSE
        v_pais_bloqueado := public.is_country_blocked(p_country);
    END IF;

    RETURN jsonb_build_object(
        'allowed', v_motivo_bloqueio IS NULL AND v_ip_ok AND NOT v_pais_bloqueado,
        'reason', CASE
            WHEN v_motivo_bloqueio IS NOT NULL THEN 'IP_BLOCKED'
            WHEN v_pais_bloqueado THEN 'COUNTRY_BLOCKED'
            WHEN NOT v_ip_ok THEN 'IP_NOT_WHITELISTED'
            WHEN NOT v_whitelist_ativa THEN 'WHITELIST_DISABLED'
            ELSE 'OK'
        END,
        'blocked_reason', v_motivo_bloqueio,
        'whitelist_active', v_whitelist_ativa,
        'ip_checked', p_ip IS NOT NULL
    );
END;
$function$
