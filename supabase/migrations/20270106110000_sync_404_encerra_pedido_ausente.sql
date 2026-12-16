-- ============================================================================
-- Pedido ativo que o provedor nao conhece mais passa a ser encerrado
-- ============================================================================
-- SINTOMA: 37 dos 50 pedidos locais (74%) estavam como "em transito" — 13
-- ON_GOING, 11 PENDING, 8 PICKED_UP e 5 MATCHED — todos criados entre 30/07 e
-- 27/08/2026. Nenhum pedido novo entrou desde entao.
--
-- CAUSA: a sincronizacao (cron `lalamove-sync-active`, a cada 10 min) consulta
-- cada pedido ativo na Lalamove. Para os 37, a API responde 404
-- ERR_ORDER_NOT_FOUND. `lalamove-api/index.ts` transformava esse 404 num item
-- de `errors[]` e o job terminava COMPLETED com `synced: 0`. Resultado: o
-- pedido nunca saia do status ativo, o painel mostrava entrega em andamento ha
-- quatro meses e os alertas de "pedido parado" nunca cessavam.
--
-- Agravante: `monitor_stale_active_orders` so olha pedidos com updated_at nos
-- ultimos 7 dias (`p_lookback`). A guarda foi posta justamente porque "o
-- backlog historico de pedidos parados desde agosto geraria dezenas de alertas
-- na primeira rodada" — ou seja, o backlog era conhecido e foi escondido em
-- vez de resolvido. Pedido mais velho que a janela fica invisivel para sempre.
--
-- CORRECAO (codigo em lalamove-api): o 404 agora vem marcado como
-- `not_found`; na primeira coleta so registra a ocorrencia em
-- `lalamove_orders.metadata.sync_404_*`, na segunda encerra o pedido local com
-- EXPIRED e abre alerta para conferencia. Dois 404 em coletas separadas por
-- 10 min descartam resposta avulsa.
--
-- Esta migration trata o backlog ja existente: enfileira UMA sincronizacao por
-- pedido ativo antigo para que o codigo novo decida o destino de cada um. Nao
-- marca nada como encerrado por conta propria — quem decide e a resposta do
-- provedor, pedido por pedido. Os 8 PICKED_UP com `actual_delivery`
-- preenchido mostram entrega registrada; o metadata guarda o status anterior,
-- entao a informacao nao se perde.
--
-- Idempotente: dedup_key por pedido e por dia; reexecutar nao duplica job.
-- REVERTER: nenhum efeito permanente alem de jobs `lalamove_sync` na fila.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enfileirar_sync_de_pedidos_ativos_antigos(
  p_mais_antigo_que interval DEFAULT interval '7 days',
  p_limite integer DEFAULT 200
)
RETURNS TABLE (enfileirados integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_slot text := to_char(now(), 'YYYYMMDD');
  v_count integer := 0;
BEGIN
  WITH alvo AS (
    SELECT o.id
      FROM public.lalamove_orders o
     WHERE o.status IN ('ASSIGNING_DRIVER', 'PENDING', 'MATCHED', 'ON_GOING', 'PICKED_UP', 'DELIVERING')
       AND o.lalamove_id IS NOT NULL
       AND o.updated_at <= now() - p_mais_antigo_que
     ORDER BY o.updated_at ASC
     LIMIT p_limite
  ), inseridos AS (
    SELECT public.add_job(
             p_type         => 'lalamove_sync',
             p_payload      => jsonb_build_object('orderId', a.id),
             p_priority     => 3,
             p_max_attempts => 2,
             p_dedup_key    => 'lalamove_sync:backlog404:' || a.id::text || ':' || v_slot,
             p_metadata     => jsonb_build_object('source', 'backlog_404_encerramento')
           ) AS job_id
      FROM alvo a
  )
  SELECT count(*) INTO v_count FROM inseridos WHERE job_id IS NOT NULL;

  RETURN QUERY SELECT v_count;
END;
$function$;

COMMENT ON FUNCTION public.enfileirar_sync_de_pedidos_ativos_antigos(interval, integer) IS
  'Enfileira uma sincronizacao para cada pedido ativo sem movimento ha mais de N dias, para que a lalamove-api confirme no provedor se ele ainda existe e encerre os que respondem 404. Rodar manualmente apos a implantacao; nao ha cron por ser correcao de backlog unico.';

REVOKE ALL ON FUNCTION public.enfileirar_sync_de_pedidos_ativos_antigos(interval, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enfileirar_sync_de_pedidos_ativos_antigos(interval, integer) FROM anon;
REVOKE ALL ON FUNCTION public.enfileirar_sync_de_pedidos_ativos_antigos(interval, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.enfileirar_sync_de_pedidos_ativos_antigos(interval, integer) TO service_role;
