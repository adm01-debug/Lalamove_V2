-- Item 358 da auditoria de 14/12: as medias e taxas dos Relatorios Avancados
-- eram calculadas no navegador sobre todas as linhas do periodo.
--
-- `fetchPeriodRange` baixa o periodo inteiro (atual + janela anterior, ate
-- 20 paginas de 1000 cada) para, no fim, produzir seis numeros de Performance
-- e quatro de Comparacao. Com volume, o relatorio fica lento e caro — e os
-- cards de topo so precisam de contagens.
--
-- Esta funcao entrega exatamente esses numeros, no banco, com as MESMAS regras
-- das fontes unicas do front:
--   * concluido/cancelado -> isCompleted/isCancelled (tipos.ts)
--   * pontualidade        -> src/lib/onTimeRate.ts (so o mensuravel conta)
--   * duracao             -> src/lib/deliveryDuration.ts (descarta <= 0 ou >= 480)
--   * atraso medio        -> delay_minutes != null
--   * POD                 -> requires_pod e pod_received
--
-- A janela anterior e parametro (o front ja calcula start/end das duas janelas),
-- entao a mesma funcao serve para periodo atual e para o periodo anterior.
--
-- Nada e removido do caminho atual: as linhas continuam sendo baixadas para os
-- graficos (heatmap, diario, geografia), que precisam do dado individual. O que
-- muda e que os cards deixam de depender desse volume — e continuam corretos se
-- a paginacao for truncada em MAX_PAGES.
--
-- Reverter: DROP FUNCTION IF EXISTS public.get_performance_por_periodo(timestamptz, timestamptz);

CREATE OR REPLACE FUNCTION public.get_performance_por_periodo(
  p_from timestamptz,
  p_to   timestamptz
)
RETURNS TABLE (
  total                bigint,
  completed            bigint,
  cancelled            bigint,
  measured             bigint,
  on_time              bigint,
  avg_duration_minutes numeric,
  avg_delay_minutes    numeric,
  total_cost           numeric,
  pod_required         bigint,
  pod_received         bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      o.status,
      o.total_cost,
      o.delay_minutes,
      o.requires_pod,
      o.pod_received,
      o.actual_delivery,
      o.scheduled_at,
      o.estimated_delivery,
      -- Conta como entregue o que src/lib/onTimeRate.ts:19 (STATUS_ENTREGUE) ja
      -- considerava entregue: COMPLETED, DELIVERED e FINISHED. So 'COMPLETED'
      -- subestimava a pontualidade quando o pedido fecha com outro status final.
      (o.actual_delivery IS NOT NULL
        AND o.status IN ('COMPLETED', 'DELIVERED', 'FINISHED'))                    AS entregue,
      -- isCompleted de tipos.ts considera so COMPLETED; as taxas do card de
      -- Performance usam essa definicao, e a pontualidade usa `entregue` acima.
      (o.status = 'COMPLETED')                                                     AS concluido,
      EXTRACT(EPOCH FROM (o.actual_delivery - o.scheduled_at)) / 60.0               AS duracao_min,
      COALESCE(o.estimated_delivery, o.scheduled_at)                               AS prazo
    FROM public.lalamove_orders o
    WHERE o.created_at >= p_from
      AND o.created_at <= p_to
  ),
  marca AS (
    SELECT
      b.*,
      (b.entregue
        AND (b.prazo IS NOT NULL OR b.delay_minutes IS NOT NULL))                 AS mensuravel,
      (b.entregue
        AND CASE
              WHEN b.prazo IS NOT NULL THEN b.actual_delivery <= b.prazo
              ELSE COALESCE(b.delay_minutes, 0) <= 0
            END)                                                                    AS no_prazo
    FROM base b
  )
  SELECT
    COUNT(*)::bigint,
    COUNT(*) FILTER (WHERE concluido)::bigint,
    COUNT(*) FILTER (WHERE status IN ('CANCELLED', 'REJECTED', 'EXPIRED'))::bigint,
    COUNT(*) FILTER (WHERE mensuravel)::bigint,
    COUNT(*) FILTER (WHERE mensuravel AND no_prazo)::bigint,
    CASE WHEN COUNT(*) FILTER (WHERE duracao_min > 0 AND duracao_min < 480) > 0
         THEN ROUND(AVG(duracao_min) FILTER (WHERE duracao_min > 0 AND duracao_min < 480), 0)
         ELSE 0 END,
    CASE WHEN COUNT(*) FILTER (WHERE delay_minutes IS NOT NULL) > 0
         THEN ROUND(AVG(delay_minutes) FILTER (WHERE delay_minutes IS NOT NULL), 0)
         ELSE 0 END,
    ROUND(COALESCE(SUM(total_cost), 0), 2),
    COUNT(*) FILTER (WHERE requires_pod)::bigint,
    COUNT(*) FILTER (WHERE requires_pod AND pod_received)::bigint
  FROM marca;
$$;

COMMENT ON FUNCTION public.get_performance_por_periodo(timestamptz, timestamptz) IS
  'Item 358: medias e taxas dos Relatorios Avancados agregadas no banco, com as regras de onTimeRate.ts e deliveryDuration.ts.';

REVOKE ALL ON FUNCTION public.get_performance_por_periodo(timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_performance_por_periodo(timestamptz, timestamptz) TO authenticated, service_role;
