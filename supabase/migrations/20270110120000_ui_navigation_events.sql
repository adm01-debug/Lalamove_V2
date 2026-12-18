-- ============================================================================
-- Etapa 165 (UX-165 / U8) - onde o time trava para se mover entre as telas
--
-- O que existia antes: nenhuma. A decisao U8 do PLANO_UX_NAVEGACAO_200_ETAPAS
-- (linha 134) foi "tabela propria, sem provedor pago": as perguntas dos KPIs
-- 168-173 (uso do Voltar, telas sem saida, tempo de tarefa, abandono do wizard,
-- cliques de frustracao, profundidade) nao tinham onde ser guardadas.
--
-- Aqui nasce `public.ui_navigation_events`, a RPC de escrita em lote
-- (`registrar_eventos_navegacao`) e a RPC de leitura (`navegacao_visao_geral`),
-- que alimenta a aba "Navegacao" de /telemetria (etapa 174).
--
-- Por que RPC e nao INSERT direto: o navegador manda o `user_id` no corpo, e o
-- dono do dado tem que ser o servidor. A funcao sobrescreve `user_id` com
-- `auth.uid()`, limita o lote a 50 eventos e descarta o que nao e evento
-- conhecido. Sem policy de INSERT direto, nao ha como gravar evento de terceiro.
--
-- Quem le: so admin (a rota /telemetria ja exige admin e MFA; manager continua
-- sem enxergar a tela, entao a RPC nao abre nada a mais).
--
-- Retencao: 90 dias, igual as Web Vitals, e `docs/CRON_JOBS.md` ganha o job
-- `ui-navigation-retencao` as 04:40 (04:30 ja e das Web Vitals).
--
-- Reversao: SELECT cron.unschedule('ui-navigation-retencao');
--           DROP FUNCTION public.navegacao_visao_geral(integer);
--           DROP FUNCTION public.registrar_eventos_navegacao(jsonb);
--           DROP TABLE public.ui_navigation_events;
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ui_navigation_events (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL DEFAULT auth.uid(),
  session_id  text,
  event       text NOT NULL CHECK (event IN (
                'route_change', 'back_click', 'browser_back', 'overlay_open',
                'overlay_close', 'wizard_step', 'wizard_abandon',
                'guard_blocked', 'dead_end', 'rage_click')),
  from_path   text,
  to_path     text,
  via         text,
  duration_ms integer CHECK (duration_ms IS NULL OR duration_ms >= 0),
  viewport    text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Consulta do painel (evento na janela) e retencao por data.
CREATE INDEX IF NOT EXISTS idx_ui_navigation_events_event_created
  ON public.ui_navigation_events (event, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ui_navigation_events_created
  ON public.ui_navigation_events (created_at DESC);

ALTER TABLE public.ui_navigation_events ENABLE ROW LEVEL SECURITY;

-- Leitura: quem opera a telemetria. Sem policy de INSERT/UPDATE/DELETE: o dado
-- entra pela RPC abaixo, que grava o dono como auth.uid().
DROP POLICY IF EXISTS "Navegacao: leitura para admin" ON public.ui_navigation_events;
CREATE POLICY "Navegacao: leitura para admin" ON public.ui_navigation_events
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.ui_navigation_events TO authenticated;
GRANT ALL ON public.ui_navigation_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.ui_navigation_events_id_seq TO service_role;

COMMENT ON TABLE public.ui_navigation_events IS
  'Eventos de navegacao do app (etapas 166/167). Escrita: RPC registrar_eventos_navegacao. Leitura: admin.';

-- ---------------------------------------------------------------------------
-- Escrita em lote. O cliente enfileira e manda ate 50 eventos por chamada
-- (etapa 166: buffer de 10 eventos ou 5 s, sendBeacon no pagehide).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.registrar_eventos_navegacao(_eventos jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  dono uuid := auth.uid();
  inseridos integer;
BEGIN
  IF dono IS NULL THEN
    RAISE EXCEPTION 'sem sessao para registrar navegacao' USING ERRCODE = '42501';
  END IF;
  IF _eventos IS NULL OR jsonb_typeof(_eventos) <> 'array' THEN
    RAISE EXCEPTION 'payload de navegacao deve ser uma lista' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(_eventos) > 50 THEN
    RAISE EXCEPTION 'no maximo 50 eventos por chamada' USING ERRCODE = '22023';
  END IF;

  WITH validos AS (
    SELECT dono AS user_id,
           left(e->>'session_id', 64) AS session_id,
           e->>'event' AS event,
           left(e->>'from_path', 300) AS from_path,
           left(e->>'to_path', 300) AS to_path,
           left(e->>'via', 40) AS via,
           CASE
             WHEN (e->>'duration_ms') ~ '^[0-9]{1,7}$' THEN (e->>'duration_ms')::integer
           END AS duration_ms,
           left(e->>'viewport', 40) AS viewport
      FROM jsonb_array_elements(_eventos) AS e
     WHERE e->>'event' IN (
             'route_change', 'back_click', 'browser_back', 'overlay_open',
             'overlay_close', 'wizard_step', 'wizard_abandon',
             'guard_blocked', 'dead_end', 'rage_click')
  )
  INSERT INTO public.ui_navigation_events
    (user_id, session_id, event, from_path, to_path, via, duration_ms, viewport)
  SELECT user_id, session_id, event, from_path, to_path, via, duration_ms, viewport
    FROM validos;

  GET DIAGNOSTICS inseridos = ROW_COUNT;
  RETURN inseridos;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_eventos_navegacao(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_eventos_navegacao(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_eventos_navegacao(jsonb) TO service_role;

COMMENT ON FUNCTION public.registrar_eventos_navegacao(jsonb) IS
  'Grava ate 50 eventos de navegacao para o usuario da sessao. Evento desconhecido e descartado.';

-- ---------------------------------------------------------------------------
-- Leitura para a aba "Navegacao" de /telemetria (etapa 174).
-- Devolve, por rota de destino, os numeros do painel numa janela de horas.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.navegacao_visao_geral(_horas integer DEFAULT 24)
RETURNS TABLE (
  to_path        text,
  visitas        bigint,
  voltar_app     bigint,
  voltar_navegador bigint,
  becos_sem_saida bigint,
  cliques_de_frustracao bigint,
  ms_mediana_troca double precision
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
    SELECT n.to_path,
           count(*) FILTER (WHERE n.event = 'route_change')::bigint AS visitas,
           count(*) FILTER (WHERE n.event = 'back_click')::bigint AS voltar_app,
           count(*) FILTER (WHERE n.event = 'browser_back')::bigint AS voltar_navegador,
           count(*) FILTER (WHERE n.event = 'dead_end')::bigint AS becos_sem_saida,
           count(*) FILTER (WHERE n.event = 'rage_click')::bigint AS cliques_de_frustracao,
           percentile_cont(0.50) WITHIN GROUP (ORDER BY n.duration_ms)
             FILTER (WHERE n.event = 'route_change' AND n.duration_ms IS NOT NULL) AS ms_mediana_troca
      FROM public.ui_navigation_events n
     WHERE n.created_at >= now() - make_interval(hours => janela)
       AND n.to_path IS NOT NULL
     GROUP BY n.to_path
     ORDER BY visitas DESC, n.to_path
     LIMIT 200;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_visao_geral(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.navegacao_visao_geral(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.navegacao_visao_geral(integer) TO service_role;

COMMENT ON FUNCTION public.navegacao_visao_geral(integer) IS
  'Numeros da navegacao por rota na janela (1..2160 h). Exige papel admin.';

-- Retencao de 90 dias, no mesmo formato das Web Vitals.
CREATE OR REPLACE FUNCTION public.limpar_eventos_de_navegacao_antigos()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  removidos integer;
BEGIN
  DELETE FROM public.ui_navigation_events WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS removidos = ROW_COUNT;
  RETURN removidos;
END;
$$;

REVOKE ALL ON FUNCTION public.limpar_eventos_de_navegacao_antigos() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.limpar_eventos_de_navegacao_antigos() TO service_role;

COMMENT ON FUNCTION public.limpar_eventos_de_navegacao_antigos() IS
  'Retencao de 90 dias dos eventos de navegacao (cron ui-navigation-retencao).';

-- Horario 04:40: 04:30 e das Web Vitals, 04:15 domingo e da limpeza semanal
-- (docs/CRON_JOBS.md). Guarda de existencia igual a 20261219093100.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ui-navigation-retencao') THEN
      PERFORM cron.unschedule('ui-navigation-retencao');
    END IF;
    PERFORM cron.schedule(
      'ui-navigation-retencao',
      '40 4 * * *',
      $cron$SELECT public.limpar_eventos_de_navegacao_antigos()$cron$
    );
  ELSE
    RAISE WARNING 'pg_cron ausente: ui-navigation-retencao nao agendado';
  END IF;
END $$;
