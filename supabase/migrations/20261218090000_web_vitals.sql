-- ============================================================================
-- Etapa 100 - as metricas Web Vitals da producao ficam visiveis em /performance
--
-- O que existia antes: `src/utils/webVitals.ts` media LCP/INP/CLS/FCP/TTFB e o
-- painel /performance mostrava apenas as metricas da SESSAO do proprio usuario
-- (`useWebVitals`). `initWebVitals` aceitava `analyticsEndpoint`, mas o
-- `src/main.tsx` nunca passava um: nada era enviado, entao nao havia como o
-- operador ver a performance real dos clientes em producao.
--
-- Aqui nasce o destino do envio: `public.web_vitals` (escrita apenas pela edge
-- `web-vitals`, com service_role) e a RPC `web_vitals_resumo`, que devolve
-- p50/p75 por metrica na janela pedida.
--
-- Por que a tabela nao aceita INSERT de `authenticated`: o corpo enviado pelo
-- navegador nao pode ser fonte de verdade. Se o usuario pudesse inserir,
-- qualquer conta autenticada poderia inventar metricas e mascarar uma
-- regressao real. Somente a edge escreve.
--
-- Reversao: DROP FUNCTION public.web_vitals_resumo(integer); DROP TABLE
-- public.web_vitals;
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.web_vitals (
  id              bigserial PRIMARY KEY,
  metric          text NOT NULL CHECK (metric IN ('LCP', 'INP', 'CLS', 'FCP', 'TTFB')),
  value           double precision NOT NULL CHECK (value >= 0),
  rating          text NOT NULL CHECK (rating IN ('good', 'needs-improvement', 'poor')),
  metric_id       text,
  delta           double precision,
  navigation_type text,
  page            text NOT NULL,
  connection      text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Consulta do painel: uma metrica na janela (metric + created_at) e retencao
-- por data (created_at sozinho).
CREATE INDEX IF NOT EXISTS idx_web_vitals_metric_created
  ON public.web_vitals (metric, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_web_vitals_created
  ON public.web_vitals (created_at DESC);

ALTER TABLE public.web_vitals ENABLE ROW LEVEL SECURITY;

-- Leitura para quem opera: manager e admin veem o painel /performance
-- (a rota ja exige requiredRole="manager"). Sem policy de INSERT/UPDATE/DELETE:
-- o dado vem do navegador e e gravado pela edge com service_role.
DROP POLICY IF EXISTS "Web vitals: leitura para gestao" ON public.web_vitals;
CREATE POLICY "Web vitals: leitura para gestao" ON public.web_vitals
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

GRANT SELECT ON public.web_vitals TO authenticated;
GRANT ALL ON public.web_vitals TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.web_vitals_id_seq TO service_role;

COMMENT ON TABLE public.web_vitals IS
  'Web Vitals enviados pelo navegador em producao (edge web-vitals). Leitura: manager/admin.';

-- Resumo por metrica. SECURITY DEFINER porque a policy acima ja cobre a
-- leitura, mas a agregacao precisa rodar com o mesmo search_path e sem depender
-- de a sessao ter SELECT na tabela; a checagem de papel e explicita e acontece
-- antes de qualquer leitura.
CREATE OR REPLACE FUNCTION public.web_vitals_resumo(_horas integer DEFAULT 24)
RETURNS TABLE (
  metric   text,
  samples  bigint,
  p50      double precision,
  p75      double precision,
  fora_do_bom bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  janela integer := greatest(1, least(coalesce(_horas, 24), 720));
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) THEN
    RAISE EXCEPTION 'sem permissao para ler as web vitals' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT v.metric,
           count(*)::bigint AS samples,
           percentile_cont(0.50) WITHIN GROUP (ORDER BY v.value) AS p50,
           percentile_cont(0.75) WITHIN GROUP (ORDER BY v.value) AS p75,
           count(*) FILTER (WHERE v.rating <> 'good')::bigint AS fora_do_bom
      FROM public.web_vitals v
     WHERE v.created_at >= now() - make_interval(hours => janela)
     GROUP BY v.metric
     ORDER BY v.metric;
END;
$$;

REVOKE ALL ON FUNCTION public.web_vitals_resumo(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.web_vitals_resumo(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.web_vitals_resumo(integer) TO service_role;

COMMENT ON FUNCTION public.web_vitals_resumo(integer) IS
  'p50/p75 por metrica Web Vital na janela (1..720 h). Exige papel admin ou manager.';

-- Retencao: o volume de beacon e alto e o painel so olha janelas curtas. Mantem
-- 90 dias e descarta o resto (cron diario).
CREATE OR REPLACE FUNCTION public.limpar_web_vitals_antigas()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  removidas integer;
BEGIN
  DELETE FROM public.web_vitals WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS removidas = ROW_COUNT;
  RETURN removidas;
END;
$$;

REVOKE ALL ON FUNCTION public.limpar_web_vitals_antigas() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.limpar_web_vitals_antigas() TO service_role;
