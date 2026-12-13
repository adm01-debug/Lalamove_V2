-- Advisor `materialized_view_in_api`: `driver_stats_cache` esta exposta ao papel
-- `authenticated` inteiro, e ela carrega dado pessoal de motorista
-- (`driver_name`, `phone`) e o `risk_score`/`risk_level` calculado pela operacao.
--
-- O front so mostra essa MV em `/cache-monitoring`, rota que exige `manager`
-- (`src/App.tsx:173`). O guard da rota, porem, nao e barreira de banco: qualquer
-- usuario logado -- inclusive `viewer` -- le a view direto pelo PostgREST
-- (`GET /rest/v1/driver_stats_cache?select=*`), porque o grant e para
-- `authenticated`. Materialized view nao aceita policy de RLS, entao a saida e
-- tirar o grant do papel e servir pelo caminho que sabe checar papel.
--
-- Correcao em duas etapas (esta e a 1a):
--   A) cria a RPC `driver_stats_manager` (`SECURITY DEFINER`, mesma checagem
--      `has_role` de `listar_operadores_mensagem`) e o front passa a ler por ela,
--      SEM revogar nada -- assim nada quebra enquanto o codigo novo nao esta em
--      producao;
--   B) `20261228092100_driver_stats_cache_encerra_grant.sql` revoga o `SELECT`
--      de `authenticated` na MV, depois que o front novo ja esta no ar.
--
-- As outras duas MVs de metricas (`delivery_metrics_cache`, `hourly_metrics_cache`)
-- ficam como estao: so tem agregado (contagem e valor por dia/hora), sem dado
-- pessoal, e o painel de cache precisa delas.

CREATE OR REPLACE FUNCTION public.driver_stats_manager(
  p_metrica text DEFAULT 'total_deliveries',
  p_limit   integer DEFAULT 100
)
RETURNS TABLE (
  driver_id            uuid,
  driver_name          text,
  phone                text,
  total_deliveries     integer,
  completed_deliveries integer,
  cancelled_deliveries integer,
  avg_rating           numeric,
  last_delivery_at     timestamptz,
  cached_at            timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  -- Whitelist da coluna de ordenacao: `p_metrica` vem do chamador e nao pode
  -- virar identificador livre no `format(%I)`.
  v_metrica text := CASE WHEN p_metrica = 'avg_rating' THEN 'avg_rating' ELSE 'total_deliveries' END;
  v_limit   integer := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500);
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  ) THEN
    -- Vazio em vez de erro: o painel trata lista vazia, e um papel sem acesso
    -- nao descobre pelo 403 se ha ou nao motorista cadastrado.
    RETURN;
  END IF;

  RETURN QUERY EXECUTE format(
    'SELECT d.driver_id, d.driver_name, d.phone, d.total_deliveries,
            d.completed_deliveries, d.cancelled_deliveries, d.avg_rating,
            d.last_delivery_at, d.cached_at
       FROM public.driver_stats_cache d
      ORDER BY d.%I DESC NULLS LAST
      LIMIT $1', v_metrica) USING v_limit;
END;
$fn$;

COMMENT ON FUNCTION public.driver_stats_manager(text, integer) IS
  'Painel de cache (/cache-monitoring): estatisticas por motorista. So responde a manager/admin. Substitui a leitura direta de `driver_stats_cache` pelo front.';

REVOKE ALL   ON FUNCTION public.driver_stats_manager(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.driver_stats_manager(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.driver_stats_manager(text, integer) TO service_role;

-- A revogacao do `SELECT` de `authenticated` na MV NAO acontece aqui: ela fica
-- para `20261228092100_driver_stats_cache_encerra_grant.sql`, aplicada depois que
-- esta versao do front (que ja usa a RPC) esta em producao. Revogar nesta mesma
-- migration derrubaria o painel `/cache-monitoring` no intervalo entre aplicar o
-- banco e o deploy do front.

-- Falha alto (e desfaz) se a RPC nao tiver ficado utilizavel pelo painel.
DO $$
BEGIN
  IF NOT has_function_privilege('authenticated', 'public.driver_stats_manager(text, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated perdeu a RPC driver_stats_manager; o painel de cache pararia';
  END IF;
  IF has_function_privilege('anon', 'public.driver_stats_manager(text, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon nao pode executar driver_stats_manager';
  END IF;
END;
$$;