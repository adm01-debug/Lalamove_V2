-- A-058 / QA-143 (segunda parte): "Bloquear IP" nao bloqueava nada.
-- ----------------------------------------------------------------------------
-- A tela Protecao > Rate Limiting escreve em `public.blocked_ips` desde sempre
-- (src/hooks/useRateLimiting.ts, mutation blockIP) e nenhuma edge, funcao ou
-- trigger lia essa tabela: bloquear um IP pela tela nao impedia requisicao
-- nenhuma. Em producao a tabela tem 0 linhas hoje justamente porque o resultado
-- do botao era invisivel.
--
-- Aqui a tabela entra na mesma guarda de rede criada para `ip_whitelist` e
-- `geo_blocks` (`check_network_access`, migration 20261228120000), que ja roda
-- em `lalamove-api` e `evaluate-driver`. Uma definicao so: a versao desta
-- migration e a vigente.
--
-- Regra de vigencia: conta como bloqueado `is_permanent = true` OU
-- `expires_at` no futuro. Linha com `is_permanent` nulo/false e sem
-- `expires_at` NAO bloqueia: cadastro incompleto nao pode trancar o dono fora
-- do proprio sistema, e a tela sempre grava uma das duas coisas.
--
-- Comparacao exata de IP (`ip_address = p_ip`). `blocked_ips` nao tem coluna de
-- faixa CIDR; para faixa existe `ip_whitelist.cidr_range`.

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
$$;

COMMENT ON FUNCTION public.check_network_access(INET, TEXT) IS
    'A-058/QA-143: decide se a requisicao pode seguir (IP bloqueado, whitelist de IP, bloqueio geografico). Fail-open com whitelist vazia.';

-- Contador de tentativas do IP bloqueado. Fica fora de `check_network_access`
-- porque aquela e STABLE (so leitura) e esta escreve. Chamada pela edge apenas
-- quando a requisicao foi recusada por IP_BLOCKED, sem bloquear a resposta.
CREATE OR REPLACE FUNCTION public.record_blocked_attempt(p_ip INET)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

COMMENT ON FUNCTION public.record_blocked_attempt(INET) IS
    'A-058/QA-143: soma uma tentativa recusada ao IP bloqueado e marca a hora.';

-- So as edges (service_role) chamam. Expor ao navegador permitiria sondar a
-- lista de bloqueios e inflar o contador a vontade.
REVOKE ALL ON FUNCTION public.check_network_access(INET, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_network_access(INET, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.record_blocked_attempt(INET) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_blocked_attempt(INET) TO service_role;