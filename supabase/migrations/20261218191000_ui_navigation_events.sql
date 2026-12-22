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
--           DROP FUNCTION public.navegacao_experimentos(integer);
--           DROP FUNCTION public.navegacao_indice_experimento(uuid, text);
--           DROP FUNCTION public.navegacao_heatmap_cliques(integer);
--           DROP FUNCTION public.navegacao_rotas_sem_visita(text[], integer);
--           DROP FUNCTION public.navegacao_profundidade_largura(integer);
--           DROP FUNCTION public.navegacao_tarefas_resumo(integer);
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
                'guard_blocked', 'dead_end', 'rage_click',
                'task_start', 'task_end', 'click_grid', 'fab_click')),
  from_path   text,
  to_path     text,
  via         text,
  -- Etapa 178: braco do experimento que a tela exibia (ex.: `back-button-label: icone + texto`).
  variante    text CHECK (variante IS NULL OR char_length(variante) <= 80),
  task_id     text,
  duration_ms integer CHECK (duration_ms IS NULL OR duration_ms >= 0),
  viewport    text,
  -- Etapa 176: celula da grade 20x20 (`x,y`, de 0 a 19) do clique amostrado.
  click_grid  text CHECK (click_grid IS NULL OR click_grid ~ '^([0-9]|1[0-9]),([0-9]|1[0-9])$'),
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
           left(e->>'via', 80) AS via,
           left(e->>'variante', 80) AS variante,
           left(e->>'task_id', 40) AS task_id,
           CASE
             WHEN (e->>'duration_ms') ~ '^[0-9]{1,7}$' THEN (e->>'duration_ms')::integer
           END AS duration_ms,
           left(e->>'viewport', 40) AS viewport,
           CASE
             WHEN e->>'click_grid' ~ '^([0-9]|1[0-9]),([0-9]|1[0-9])$' THEN e->>'click_grid'
           END AS click_grid
      FROM jsonb_array_elements(_eventos) AS e
     WHERE e->>'event' IN (
             'route_change', 'back_click', 'browser_back', 'overlay_open',
             'overlay_close', 'wizard_step', 'wizard_abandon',
             'guard_blocked', 'dead_end', 'rage_click',
             'task_start', 'task_end', 'click_grid', 'fab_click')
  )
  INSERT INTO public.ui_navigation_events
    (user_id, session_id, event, from_path, to_path, via, variante, task_id, duration_ms, viewport, click_grid)
  SELECT user_id, session_id, event, from_path, to_path, via, variante, task_id, duration_ms, viewport, click_grid
    FROM validos;

  GET DIAGNOSTICS inseridos = ROW_COUNT;
  RETURN inseridos;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_eventos_navegacao(jsonb) FROM PUBLIC, anon;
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

REVOKE ALL ON FUNCTION public.navegacao_visao_geral(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.navegacao_visao_geral(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.navegacao_visao_geral(integer) TO service_role;

COMMENT ON FUNCTION public.navegacao_visao_geral(integer) IS
  'Numeros da navegacao por rota na janela (1..2160 h). Exige papel admin.';

-- ---------------------------------------------------------------------------
-- Etapa 171 (KPI 4): funil do wizard de novo pedido por passo.
-- `wizard_step` marca cada passo aberto (via = passo) e `wizard_abandon` marca
-- onde o operador fechou sem concluir. "Concluiu" = a sessao que passou pelo
-- passo gerou `task_end` de `criar_pedido` (NewOrderDialog: `done`).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.navegacao_wizard_funil(_horas integer DEFAULT 168)
RETURNS TABLE (
  passo      text,
  iniciaram  bigint,
  concluiram bigint,
  abandonaram bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  janela integer := greatest(1, least(coalesce(_horas, 168), 2160));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler o funil do wizard' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH recorte AS (
      SELECT n.session_id, n.event, n.via, n.task_id
        FROM public.ui_navigation_events n
       WHERE n.created_at >= now() - make_interval(hours => janela)
         AND (n.event IN ('wizard_step', 'wizard_abandon') OR
              (n.event = 'task_end' AND n.task_id = 'criar_pedido'))
    ),
    concluidas AS (
      SELECT DISTINCT r.session_id
        FROM recorte r
       WHERE r.event = 'task_end'
    )
    SELECT r.via,
           count(DISTINCT r.session_id) FILTER (WHERE r.event = 'wizard_step')::bigint,
           count(DISTINCT r.session_id) FILTER (WHERE r.event = 'wizard_step'
                                                  AND c.session_id IS NOT NULL)::bigint,
           count(DISTINCT r.session_id) FILTER (WHERE r.event = 'wizard_abandon')::bigint
      FROM recorte r
      LEFT JOIN concluidas c ON c.session_id = r.session_id
     WHERE r.event IN ('wizard_step', 'wizard_abandon')
       AND r.via IS NOT NULL
     GROUP BY r.via
     ORDER BY 2 DESC, r.via;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_wizard_funil(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.navegacao_wizard_funil(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.navegacao_wizard_funil(integer) TO service_role;

COMMENT ON FUNCTION public.navegacao_wizard_funil(integer) IS
  'Funil do wizard de novo pedido por passo (wizard_step/wizard_abandon x task_end criar_pedido). Exige papel admin.';

-- ---------------------------------------------------------------------------
-- Etapa 176: heatmap de cliques proprio. Agrega a amostra (5% das sessoes)
-- por rota, bucket de viewport e celula da grade 20x20. Sem screenshot, sem
-- coordenada crua: a celula e o maximo que o banco recebe.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.navegacao_heatmap_cliques(_dias integer DEFAULT 30)
RETURNS TABLE (
  rota         text,
  viewport     text,
  celula       text,
  cliques      bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  janela integer := greatest(1, least(coalesce(_dias, 30), 90));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler o heatmap de cliques' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT n.to_path AS rota,
           left(coalesce(n.viewport, 'desconhecido'), 20) AS viewport,
           n.click_grid AS celula,
           count(*)::bigint AS cliques
      FROM public.ui_navigation_events n
     WHERE n.event = 'click_grid'
       AND n.to_path IS NOT NULL
       AND n.click_grid IS NOT NULL
       AND n.created_at >= now() - make_interval(days => janela)
     GROUP BY n.to_path, left(coalesce(n.viewport, 'desconhecido'), 20), n.click_grid
     ORDER BY cliques DESC
     LIMIT 5000;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_heatmap_cliques(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.navegacao_heatmap_cliques(integer) TO authenticated, service_role;

COMMENT ON FUNCTION public.navegacao_heatmap_cliques(integer) IS
  'Etapa 176: cliques amostrados (5%) por rota, bucket de viewport e celula da grade 20x20 na janela de dias (1..90). Exige papel admin.';

-- ---------------------------------------------------------------------------
-- Etapa 178 (UX-178): infraestrutura minima de A/B.
-- `navegacao_indice_experimento` e o espelho SQL de `hashDaAtribuicao` em
-- `src/lib/experiment.ts` (FNV-1a de 32 bits sobre `userId:chave`). O painel
-- calcula o braco de TODOS os eventos do usuario — inclusive os do grupo
-- controle, que nao mudam a tela e por isso nao carregam marca no evento.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.navegacao_indice_experimento(_user_id uuid, _chave text)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  entrada text := coalesce(_chave, '') || ':' || coalesce(_user_id::text, '');
  hash bigint := 2166136261;
  i integer;
BEGIN
  FOR i IN 1..char_length(entrada) LOOP
    hash := (hash # ascii(substr(entrada, i, 1))) & 4294967295;
    hash := (hash * 16777619) & 4294967295;
  END LOOP;
  RETURN (hash % 2)::integer;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_indice_experimento(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.navegacao_indice_experimento(uuid, text) TO authenticated, service_role;

COMMENT ON FUNCTION public.navegacao_indice_experimento(uuid, text) IS
  'Etapa 178: braco (0 ou 1) do usuario no experimento de chave informada. Espelho SQL de src/lib/experiment.ts.';

-- ---------------------------------------------------------------------------
-- Etapa 178/179/180: comparacao dos bracos dos experimentos de navegacao.
--   back-button-label: 0 = 'icone' (controle), 1 = 'icone+texto'
--   fab-mobile:       0 = 'com' (FAB),        1 = 'sem'
-- As chaves e a ordem das variantes sao as mesmas de src/lib/experiment.ts.
-- `cliques_canto_inferior` usa a amostra de 5% (click_grid): coluna >= 16 e
-- linha >= 16 da grade 20x20 — onde o FAB fica no mobile.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.navegacao_experimentos(_dias integer DEFAULT 30)
RETURNS TABLE (
  experimento            text,
  variante               text,
  usuarios               bigint,
  sessoes                bigint,
  cliques_no_voltar      bigint,
  cliques_no_fab         bigint,
  tarefas_concluidas     bigint,
  voltar_do_navegador    bigint,
  rage_clicks            bigint,
  cliques_canto_inferior bigint,
  usuarios_com_fab       bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  janela integer := greatest(1, least(coalesce(_dias, 30), 90));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler os experimentos de navegacao' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH base AS (
      SELECT e.user_id, e.session_id, e.event, e.click_grid,
             CASE public.navegacao_indice_experimento(e.user_id, 'back-button-label')
               WHEN 0 THEN 'icone' ELSE 'icone+texto' END AS braco_voltar,
             CASE public.navegacao_indice_experimento(e.user_id, 'fab-mobile')
               WHEN 0 THEN 'com' ELSE 'sem' END AS braco_fab
        FROM public.ui_navigation_events e
       WHERE e.created_at >= now() - make_interval(days => janela)
         AND e.user_id IS NOT NULL
    ),
    por_experimento AS (
      SELECT 'back-button-label'::text AS experimento, braco_voltar AS variante,
             user_id, session_id, event, click_grid
        FROM base
      UNION ALL
      SELECT 'fab-mobile'::text, braco_fab, user_id, session_id, event, click_grid
        FROM base
    )
    SELECT p.experimento,
           p.variante,
           count(DISTINCT p.user_id)::bigint,
           count(DISTINCT (p.user_id, p.session_id))::bigint,
           count(*) FILTER (WHERE p.event = 'back_click')::bigint,
           count(*) FILTER (WHERE p.event = 'fab_click')::bigint,
           count(*) FILTER (WHERE p.event = 'task_end')::bigint,
           count(*) FILTER (WHERE p.event = 'browser_back')::bigint,
           count(*) FILTER (WHERE p.event = 'rage_click')::bigint,
           count(*) FILTER (WHERE p.event = 'click_grid' AND p.click_grid IS NOT NULL
                              AND split_part(p.click_grid, ',', 1)::int >= 16
                              AND split_part(p.click_grid, ',', 2)::int >= 16)::bigint,
           count(DISTINCT p.user_id) FILTER (WHERE p.event = 'fab_click')::bigint
      FROM por_experimento p
     GROUP BY p.experimento, p.variante
     ORDER BY p.experimento, p.variante;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_experimentos(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.navegacao_experimentos(integer) TO authenticated, service_role;

COMMENT ON FUNCTION public.navegacao_experimentos(integer) IS
  'Etapas 178/179/180: numeros por braco dos experimentos de navegacao na janela de dias (1..90). Exige papel admin.';

-- ---------------------------------------------------------------------------
-- Etapa 173 (KPI 6): profundidade (telas por sessao) e largura (rotas
-- distintas) da navegacao por papel. "Papel" e o de maior privilegio entre os
-- papeis ativos do usuario em user_roles (admin > manager > operator > viewer);
-- usuario sem papel entra como 'sem_papel'.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.navegacao_profundidade_largura(_dias integer DEFAULT 30)
RETURNS TABLE (
  papel              text,
  sessoes            bigint,
  rotas_distintas    bigint,
  profundidade_media double precision,
  profundidade_p50   double precision,
  profundidade_p90   double precision
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  janela integer := greatest(1, least(coalesce(_dias, 30), 90));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler a profundidade da navegacao' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH papel_do_usuario AS (
      SELECT ur.user_id,
             CASE
               WHEN bool_or(ur.role = 'admin') THEN 'admin'
               WHEN bool_or(ur.role = 'manager') THEN 'manager'
               WHEN bool_or(ur.role = 'operator') THEN 'operator'
               ELSE 'viewer'
             END AS papel
        FROM public.user_roles ur
       WHERE ur.is_active IS NOT FALSE
         AND (ur.expires_at IS NULL OR ur.expires_at > now())
       GROUP BY ur.user_id
    ),
    base AS (
      SELECT coalesce(p.papel, 'sem_papel') AS papel,
             n.user_id,
             coalesce(n.session_id, 'sem-sessao') AS sessao,
             n.to_path
        FROM public.ui_navigation_events n
        LEFT JOIN papel_do_usuario p ON p.user_id = n.user_id
       WHERE n.event = 'route_change'
         AND n.to_path IS NOT NULL
         AND n.created_at >= now() - make_interval(days => janela)
    ),
    por_sessao AS (
      SELECT b.papel,
             b.user_id,
             b.sessao,
             count(*)::double precision AS telas
        FROM base b
       GROUP BY b.papel, b.user_id, b.sessao
    ),
    agregado AS (
      SELECT s.papel,
             count(*)::bigint AS sessoes,
             avg(s.telas) AS profundidade_media,
             percentile_cont(0.50) WITHIN GROUP (ORDER BY s.telas) AS profundidade_p50,
             percentile_cont(0.90) WITHIN GROUP (ORDER BY s.telas) AS profundidade_p90
        FROM por_sessao s
       GROUP BY s.papel
    ),
    largura AS (
      SELECT b.papel,
             count(DISTINCT b.to_path)::bigint AS rotas_distintas
        FROM base b
       GROUP BY b.papel
    )
    SELECT a.papel,
           a.sessoes,
           l.rotas_distintas,
           a.profundidade_media,
           a.profundidade_p50,
           a.profundidade_p90
      FROM agregado a
      JOIN largura l ON l.papel = a.papel
     ORDER BY a.sessoes DESC, a.papel;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_profundidade_largura(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.navegacao_profundidade_largura(integer) TO authenticated, service_role;

COMMENT ON FUNCTION public.navegacao_profundidade_largura(integer) IS
  'KPI 6 (etapa 173): sessoes, rotas distintas e telas por sessao (media/p50/p90) por papel na janela de dias (1..90). Exige papel admin.';

-- ---------------------------------------------------------------------------
-- Rotas do app (lista do route-config mandada pelo painel) que nao receberam
-- nenhuma visita na janela. O banco nao conhece o route-config, por isso a
-- lista entra por parametro; o resultado e o complemento exato dela.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.navegacao_rotas_sem_visita(_rotas text[], _dias integer DEFAULT 30)
RETURNS TABLE (
  rota text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  janela integer := greatest(1, least(coalesce(_dias, 30), 90));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler as rotas sem visita' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT r.rota
      FROM (
        SELECT DISTINCT left(btrim(t.r), 200) AS rota
          FROM unnest(coalesce(_rotas, ARRAY[]::text[])) AS t(r)
         WHERE t.r IS NOT NULL
           AND length(btrim(t.r)) > 0
      ) r
     WHERE NOT EXISTS (
       SELECT 1
         FROM public.ui_navigation_events n
        WHERE n.event = 'route_change'
          AND n.to_path = r.rota
          AND n.created_at >= now() - make_interval(days => janela)
     )
     ORDER BY r.rota;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_rotas_sem_visita(text[], integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.navegacao_rotas_sem_visita(text[], integer) TO authenticated, service_role;

COMMENT ON FUNCTION public.navegacao_rotas_sem_visita(text[], integer) IS
  'KPI 6 (etapa 173): das rotas recebidas, devolve as que nao tiveram route_change na janela de dias (1..90). Exige papel admin.';

-- ---------------------------------------------------------------------------
-- Etapa 170 (KPI 3): tempo das 4 tarefas-chave (criar pedido, aprovar
-- motorista, achar pedido por codigo, responder alerta critico), p50 e p90 por
-- semana. So `task_end` entra na conta: ele carrega o `duration_ms` medido do
-- primeiro passo ao evento de conclusao.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.navegacao_tarefas_resumo(_semanas integer DEFAULT 4)
RETURNS TABLE (
  task_id  text,
  semana   date,
  amostras bigint,
  p50      double precision,
  p90      double precision
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  janela integer := greatest(1, least(coalesce(_semanas, 4), 52));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'sem permissao para ler as tarefas de navegacao' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT n.task_id,
           date_trunc('week', n.created_at)::date AS semana,
           count(*)::bigint AS amostras,
           percentile_cont(0.50) WITHIN GROUP (ORDER BY n.duration_ms) AS p50,
           percentile_cont(0.90) WITHIN GROUP (ORDER BY n.duration_ms) AS p90
      FROM public.ui_navigation_events n
     WHERE n.event = 'task_end'
       AND n.task_id IS NOT NULL
       AND n.duration_ms IS NOT NULL
       AND n.created_at >= date_trunc('week', now()) - make_interval(weeks => janela - 1)
     GROUP BY n.task_id, date_trunc('week', n.created_at)
     ORDER BY semana DESC, n.task_id;
END;
$$;

REVOKE ALL ON FUNCTION public.navegacao_tarefas_resumo(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.navegacao_tarefas_resumo(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.navegacao_tarefas_resumo(integer) TO service_role;

COMMENT ON FUNCTION public.navegacao_tarefas_resumo(integer) IS
  'p50/p90 por semana das 4 tarefas-chave (task_end.duration_ms). Exige papel admin.';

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

REVOKE ALL ON FUNCTION public.limpar_eventos_de_navegacao_antigos() FROM PUBLIC, anon;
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
