-- QA-143 (A-058): IP whitelist e bloqueio geografico eram telas que nada aplicava.
-- ----------------------------------------------------------------------------
-- `public.ip_whitelist` e `public.geo_blocks` existem desde 2025, com as funcoes
-- `is_ip_whitelisted` e `is_country_blocked`, mas nenhuma edge as consultava: um IP
-- fora da lista continuava criando pedido pago e cancelando pedido.
--
-- Decisao de arquitetura: a guarda vive nas edges sensiveis (nao no WAF do Vercel,
-- que esta bloqueado nesta conta e nao cobre chamada interna/edge-to-edge).
--
-- FAIL-OPEN quando a whitelist esta vazia: em producao `ip_whitelist` tem 0 linhas.
-- Uma guarda que exigisse lista preenchida trancaria o sistema inteiro fora na
-- primeira requisicao. Lista vazia = recurso desligado, nao = "nega todo mundo".
-- O bloqueio geografico (`geo_blocks`) segue o mesmo espirito: so nega pais listado
-- como bloqueado e vigente.
--
-- Uma funcao so, para a edge nao fazer 2 round-trips e poder auditar o motivo.

CREATE OR REPLACE FUNCTION public.check_network_access(
    p_ip      INET DEFAULT NULL,
    p_country TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_whitelist_ativa BOOLEAN;
    v_ip_ok           BOOLEAN;
    v_pais_bloqueado  BOOLEAN;
BEGIN
    -- 1) Whitelist de IP: so vale se existir pelo menos uma entrada ativa.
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

    -- 2) Bloqueio geografico: pais listado, vigente.
    IF p_country IS NULL OR length(trim(p_country)) = 0 THEN
        v_pais_bloqueado := false;
    ELSE
        v_pais_bloqueado := public.is_country_blocked(p_country);
    END IF;

    RETURN jsonb_build_object(
        'allowed', v_ip_ok AND NOT v_pais_bloqueado,
        'reason', CASE
            WHEN v_pais_bloqueado THEN 'COUNTRY_BLOCKED'
            WHEN NOT v_ip_ok THEN 'IP_NOT_WHITELISTED'
            WHEN NOT v_whitelist_ativa THEN 'WHITELIST_DISABLED'
            ELSE 'OK'
        END,
        'whitelist_active', v_whitelist_ativa,
        'ip_checked', p_ip IS NOT NULL
    );
END;
$$;

COMMENT ON FUNCTION public.check_network_access(INET, TEXT) IS
    'QA-143: decide se a requisicao pode seguir (whitelist de IP + bloqueio geografico). Fail-open com whitelist vazia.';

-- Só as edges (service_role) chamam. Nenhum usuário do navegador precisa disto,
-- e expor permitiria mapear a whitelist por tentativa.
REVOKE ALL ON FUNCTION public.check_network_access(INET, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_network_access(INET, TEXT) TO service_role;
