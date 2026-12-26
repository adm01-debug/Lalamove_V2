CREATE OR REPLACE FUNCTION public.navegacao_regressao(_semanas integer DEFAULT 1, _minimo_visitas integer DEFAULT 50)
 RETURNS TABLE(verificacao text, detalhe text, disparou boolean, alert_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
