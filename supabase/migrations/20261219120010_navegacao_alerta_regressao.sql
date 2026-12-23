-- ============================================================================
-- Etapa 181 (UX-181) - alerta de regressao de navegacao
--
-- Fecha o ciclo da telemetria de navegacao (etapas 165-180): compara a janela
-- atual com a anterior e cria um alerta `NAVIGATION_REGRESSION` quando:
--   a) a taxa de `browser_back` (Voltar do navegador / telas abertas) sobe
--      mais de 20%; ou
--   b) uma rota tem `dead_end` na janela atual e nenhum na anterior.
--
-- Exige pelo menos `_minimo_visitas` (default 50) `route_change` em CADA
-- janela para a comparacao do item (a): com pouco volume a variacao e ruido.
-- O evento `dead_end` e gravado pelo `useRegistroDeNavegacao` quando a visita
-- dura >= 3 s e termina em `popstate` sem nenhum clique interno (`to_path` = a
-- rota que ficou sem saida).
--
-- Execucao: cron `navegacao-alerta-regressao` (segunda 11:00 UTC = 08:00 de
-- Brasilia, depois do fechamento da semana anterior). A funcao nao tem grant
-- para `authenticated`: o painel le `alerts`, nao chama esta rotina. O dedup e
-- `claim_alert_notification` (um alerta por janela para `browser_back`; um por
-- rota e janela para `dead_end`), e o job `notification` leva `dedup_key`
-- proprio para o `send-notification` nao suprimir o segundo alerta da mesma
-- execucao (os dois tem o mesmo tipo e severidade, sem pedido/motorista).
--
-- Reversao: SELECT cron.unschedule('navegacao-alerta-regressao');
--           DROP FUNCTION public.navegacao_regressao(integer, integer);
--           -- o valor do enum NAVIGATION_REGRESSION nao pode ser removido no Postgres.
-- ============================================================================

-- 1) O painel ganha `rota_nova` (etapa 181): a rota nunca foi visitada antes
--    da janela. Muda o retorno, entao a funcao e recriada.
DROP FUNCTION IF EXISTS public.navegacao_visao_geral(integer);
CREATE FUNCTION public.navegacao_visao_geral(_horas integer DEFAULT 24)
RETURNS TABLE (
  to_path        text,
  visitas        bigint,
  voltar_app     bigint,
  voltar_navegador bigint,
  becos_sem_saida bigint,
  cliques_de_frustracao bigint,
  ms_mediana_troca double precision,
  rota_nova      boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  janela integer := greatest(1, least(coalesce(_horas, 24), 2160));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler a navegacao' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT b.to_path,
           count(*) FILTER (WHERE b.event = 'route_change')::bigint AS visitas,
           count(*) FILTER (WHERE b.event = 'back_click')::bigint AS voltar_app,
           count(*) FILTER (WHERE b.event = 'browser_back')::bigint AS voltar_navegador,
           count(*) FILTER (WHERE b.event = 'dead_end')::bigint AS becos_sem_saida,
           count(*) FILTER (WHERE b.event = 'rage_click')::bigint AS cliques_de_frustracao,
           percentile_cont(0.50) WITHIN GROUP (ORDER BY b.duration_ms)
             FILTER (WHERE b.event = 'route_change' AND b.duration_ms IS NOT NULL) AS ms_mediana_troca,
           NOT bool_or(b.rota_conhecida) AS rota_nova
      FROM (
        SELECT n.*,
               EXISTS (
                 SELECT 1 FROM public.ui_navigation_events p
                  WHERE p.to_path = n.to_path
                    AND p.created_at < now() - make_interval(hours => janela)
               ) AS rota_conhecida
          FROM public.ui_navigation_events n
         WHERE n.created_at >= now() - make_interval(hours => janela)
           AND n.to_path IS NOT NULL
      ) b
     GROUP BY b.to_path
     ORDER BY visitas DESC, b.to_path
     LIMIT 200;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_visao_geral(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.navegacao_visao_geral(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.navegacao_visao_geral(integer) TO service_role;

COMMENT ON FUNCTION public.navegacao_visao_geral(integer) IS
  'Numeros da navegacao por rota na janela (1..2160 h). Exige papel admin. rota_nova = nunca visitada antes da janela.';

-- 2) Comparacao entre janelas e criacao dos alertas (etapa 181).
CREATE OR REPLACE FUNCTION public.navegacao_regressao(
  _semanas integer DEFAULT 1,
  _minimo_visitas integer DEFAULT 50
)
RETURNS TABLE (
  verificacao text,
  detalhe     text,
  disparou    boolean,
  alert_id    uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_semanas integer := greatest(1, least(coalesce(_semanas, 1), 12));
  v_minimo integer := greatest(1, coalesce(_minimo_visitas, 50));
  v_inicio_atual timestamptz := now() - make_interval(weeks => v_semanas);
  v_inicio_anterior timestamptz := now() - make_interval(weeks => 2 * v_semanas);
  v_visitas_atual bigint;
  v_visitas_anterior bigint;
  v_back_atual bigint;
  v_back_anterior bigint;
  v_taxa_atual double precision;
  v_taxa_anterior double precision;
  v_variacao numeric;
  v_chave text;
  v_deve boolean;
  v_alerta uuid;
  v_titulo text;
  v_mensagem text;
  v_metadata jsonb;
  v_rota record;
  v_criados integer := 0;
BEGIN
  SELECT count(*) FILTER (WHERE created_at >= v_inicio_atual),
         count(*) FILTER (WHERE created_at >= v_inicio_anterior AND created_at < v_inicio_atual)
    INTO v_visitas_atual, v_visitas_anterior
    FROM public.ui_navigation_events
   WHERE event = 'route_change'
     AND created_at >= v_inicio_anterior;

  SELECT count(*) FILTER (WHERE created_at >= v_inicio_atual),
         count(*) FILTER (WHERE created_at >= v_inicio_anterior AND created_at < v_inicio_atual)
    INTO v_back_atual, v_back_anterior
    FROM public.ui_navigation_events
   WHERE event = 'browser_back'
     AND created_at >= v_inicio_anterior;

  -- (a) Voltar do navegador: piora de mais de 20% na taxa por tela aberta.
  verificacao := 'browser_back';
  detalhe := 'global';
  disparou := false;
  alert_id := NULL;

  IF v_visitas_atual >= v_minimo AND v_visitas_anterior >= v_minimo THEN
    v_taxa_atual := v_back_atual::double precision / v_visitas_atual;
    v_taxa_anterior := v_back_anterior::double precision / v_visitas_anterior;

    IF (v_taxa_anterior > 0 AND v_taxa_atual > v_taxa_anterior * 1.2)
       OR (v_taxa_anterior = 0 AND v_back_atual >= 5) THEN
      v_variacao := CASE
        WHEN v_taxa_anterior > 0
          THEN round(((v_taxa_atual - v_taxa_anterior) / v_taxa_anterior * 100)::numeric, 1)
        ELSE NULL
      END;
      v_chave := 'navegacao_regressao:browser_back';
      SELECT c.should_send INTO v_deve
        FROM public.claim_alert_notification(
          v_chave, 'NAVIGATION_REGRESSION'::public.alert_type, v_semanas * 604800
        ) c;

      IF COALESCE(v_deve, false) THEN
        v_titulo := CASE
          WHEN v_variacao IS NULL
            THEN 'Voltar do navegador passou a aparecer na navegação'
          ELSE format('Voltar do navegador subiu %s%% no período', v_variacao::text)
        END;
        v_mensagem := format(
          'Taxa de Voltar do navegador: %s%% na janela atual (%s de %s telas abertas) contra %s%% na anterior (%s de %s). Critério: piora acima de 20%% (janela de %s semana(s)).',
          round((v_taxa_atual * 100)::numeric, 1)::text, v_back_atual, v_visitas_atual,
          round((v_taxa_anterior * 100)::numeric, 1)::text, v_back_anterior, v_visitas_anterior,
          v_semanas
        );
        v_metadata := jsonb_build_object(
          'subtype', 'BROWSER_BACK',
          'taxa_atual_pct', round((v_taxa_atual * 100)::numeric, 2),
          'taxa_anterior_pct', round((v_taxa_anterior * 100)::numeric, 2),
          'variacao_pct', v_variacao,
          'voltar_atual', v_back_atual,
          'voltar_anterior', v_back_anterior,
          'visitas_atual', v_visitas_atual,
          'visitas_anterior', v_visitas_anterior,
          'semanas', v_semanas
        );

        INSERT INTO public.alerts (type, severity, title, message, metadata)
        VALUES ('NAVIGATION_REGRESSION'::public.alert_type, 'WARNING', v_titulo, v_mensagem, v_metadata)
        RETURNING id INTO v_alerta;

        PERFORM public.add_job(
          'notification',
          jsonb_build_object(
            'alert_id', v_alerta,
            'type', 'NAVIGATION_REGRESSION',
            'severity', 'WARNING',
            'title', v_titulo,
            'message', v_mensagem,
            'metadata', v_metadata,
            'dedup_key', 'navegacao_regressao_notify:' || v_chave
          ),
          7, 3,
          'navegacao_regressao_notify:' || v_chave,
          jsonb_build_object('source', 'navegacao_regressao')
        );

        alert_id := v_alerta;
        disparou := true;
      END IF;
    END IF;
  END IF;
  RETURN NEXT;

  -- (b) Tela sem saida (dead_end) em rota que nao tinha nenhuma na janela anterior.
  FOR v_rota IN
    SELECT a.to_path AS rota, count(*)::bigint AS qtd
      FROM public.ui_navigation_events a
     WHERE a.event = 'dead_end'
       AND a.to_path IS NOT NULL
       AND a.created_at >= v_inicio_atual
       AND NOT EXISTS (
         SELECT 1 FROM public.ui_navigation_events b
          WHERE b.event = 'dead_end'
            AND b.to_path = a.to_path
            AND b.created_at >= v_inicio_anterior
            AND b.created_at < v_inicio_atual
       )
     GROUP BY a.to_path
     ORDER BY count(*) DESC, a.to_path
  LOOP
    EXIT WHEN v_criados >= 10;

    verificacao := 'dead_end';
    detalhe := v_rota.rota;
    disparou := false;
    alert_id := NULL;
    v_chave := 'navegacao_regressao:dead_end:' || v_rota.rota;
    SELECT c.should_send INTO v_deve
      FROM public.claim_alert_notification(
        v_chave, 'NAVIGATION_REGRESSION'::public.alert_type, v_semanas * 604800
      ) c;

    IF COALESCE(v_deve, false) THEN
      v_titulo := 'Tela sem saída em rota nova: ' || v_rota.rota;
      v_mensagem := format(
        'A rota %s teve %s saída(s) pelo navegador depois de pelo menos 3 s sem nenhum clique interno, e nenhuma na janela anterior. Verifique o Voltar e a ação principal dessa tela.',
        v_rota.rota, v_rota.qtd
      );
      v_metadata := jsonb_build_object(
        'subtype', 'DEAD_END',
        'rota', v_rota.rota,
        'dead_ends', v_rota.qtd,
        'semanas', v_semanas
      );

      INSERT INTO public.alerts (type, severity, title, message, metadata)
      VALUES ('NAVIGATION_REGRESSION'::public.alert_type, 'WARNING', v_titulo, v_mensagem, v_metadata)
      RETURNING id INTO v_alerta;

      PERFORM public.add_job(
        'notification',
        jsonb_build_object(
          'alert_id', v_alerta,
          'type', 'NAVIGATION_REGRESSION',
          'severity', 'WARNING',
          'title', v_titulo,
          'message', v_mensagem,
          'metadata', v_metadata,
          'dedup_key', 'navegacao_regressao_notify:' || v_chave
        ),
        7, 3,
        'navegacao_regressao_notify:' || v_chave,
        jsonb_build_object('source', 'navegacao_regressao')
      );

      alert_id := v_alerta;
      disparou := true;
      v_criados := v_criados + 1;
    END IF;
    RETURN NEXT;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_regressao(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.navegacao_regressao(integer, integer) TO service_role;

COMMENT ON FUNCTION public.navegacao_regressao(integer, integer) IS
  'Etapa 181: cria alerta NAVIGATION_REGRESSION quando o Voltar do navegador sobe >20% ou quando uma rota ganha dead_end. Cron navegacao-alerta-regressao.';

-- 3) Canal do alerta. Sem linha em `alert_configurations`, o `send-notification`
--    responde "sem canal configurado" e o alerta so fica no painel (o mesmo
--    buraco que a 20261226153100 fechou para mensageria). `recipients` vazio de
--    proposito: o dono preenche o numero em /alert-configurations; nada vaza
--    para telefone errado.
INSERT INTO public.alert_configurations (
  alert_type,
  channel,
  is_enabled,
  notify_whatsapp,
  min_interval_seconds,
  recipients
)
VALUES
  ('NAVIGATION_REGRESSION', 'whatsapp', true, true, 3600, '{}')
ON CONFLICT (alert_type, channel) DO NOTHING;

-- Segunda 11:00 UTC = 08:00 America/Sao_Paulo. Guarda de existencia igual as
-- demais rotinas (20261219093100, 20261218191000).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'navegacao-alerta-regressao') THEN
      PERFORM cron.unschedule('navegacao-alerta-regressao');
    END IF;
    PERFORM cron.schedule(
      'navegacao-alerta-regressao',
      '0 11 * * 1',
      $cron$SELECT public.navegacao_regressao()$cron$
    );
  ELSE
    RAISE WARNING 'pg_cron ausente: navegacao-alerta-regressao nao agendado';
  END IF;
END $$;