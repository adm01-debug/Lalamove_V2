-- ============================================================================
-- QA-199 — a fila do Bitrix24 passa a ser reservada antes de processar
--
-- Problema: a edge bitrix24-process-queue lia as linhas `sync_status =
-- 'pending'` e so gravava `success`/`error` no fim (index.ts:51-55 e :303-311).
-- Duas execucoes sobrepostas — o cron de 5 min, o botao "Processar fila" e o
-- job `bitrix_sync` do dispatcher — pegavam as MESMAS linhas e mandavam o mesmo
-- crm.deal.update duas vezes.
--
-- Correcao do lado da edge (mesma PR): antes de processar, cada linha e
-- reservada com
--   UPDATE bitrix24_sync SET sync_status = 'processing'
--    WHERE id = $1 AND sync_status = 'pending'
--    RETURNING id
-- e so entra no laco o que voltou nesse RETURNING (claim atomico). O que sobra
-- em 'pending' e reprocessado na proxima execucao.
--
-- Esta migration cuida do outro lado: linha que ficou em 'processing' porque a
-- execucao morreu no meio (timeout, deploy, crash) nao pode travar a fila para
-- sempre. O trigger de status do pedido volta a marcacao para 'pending' quando a
-- propria reserva esta velha (mais de 10 min, o dobro do timeout da edge), e o
-- mesmo vale quando o pedido muda de status de novo — a mudanca nova e mais
-- importante que o estado da reserva.
--
-- Reversao: reexecutar a definicao de trigger_bitrix24_sync() de
-- 20261213090000_fila_bitrix24_drenagem_automatica.sql. Nenhuma coluna nova,
-- nenhum dado alterado.
-- ============================================================================

-- Residuo pos-descomissionamento: escrita antes da
-- `20261221150000_descomissiona_bitrix24.sql`, que removeu `public.orders` e
-- `public.bitrix24_sync`. Em banco onde o Bitrix ja foi descomissionado o
-- arquivo nao tem o que fazer -- e nao pode quebrar o `db push` por falta de
-- tabela. Restaurado do blob `ec140d7a` (98 refs) para o repositorio nao perder
-- o trabalho do QA-199.
DO $qa199$
BEGIN
  IF to_regclass('public.bitrix24_sync') IS NULL
     OR to_regclass('public.orders') IS NULL THEN
    RAISE NOTICE 'bitrix24_sync/orders ausentes (Bitrix descomissionado): 20261231170000 sem efeito';
  ELSE
    CREATE OR REPLACE FUNCTION public.trigger_bitrix24_sync()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $$
    DECLARE
      sync_record    RECORD;
      v_deal_id      integer;
    BEGIN
      IF OLD.status IS DISTINCT FROM NEW.status THEN
        SELECT * INTO sync_record FROM bitrix24_sync WHERE order_id = NEW.id LIMIT 1;

        IF sync_record IS NOT NULL OR NEW.bitrix24_deal_id IS NOT NULL THEN
          v_deal_id := COALESCE(sync_record.deal_id, NEW.bitrix24_deal_id);

          INSERT INTO bitrix24_sync (order_id, deal_id, sync_status, last_synced_at)
          VALUES (NEW.id, v_deal_id, 'pending', now())
          ON CONFLICT (order_id)
          DO UPDATE SET
            sync_status = 'pending',
            last_synced_at = now();

          -- Drenagem automatica: sem isso a linha acima so seria lida quando
          -- alguem abrisse a tela e clicasse em processar a fila.
          PERFORM public.add_job(
            'bitrix_sync',
            jsonb_build_object(
              'order_id', NEW.id,
              'deal_id',  v_deal_id,
              'status',   NEW.status
            ),
            5,
            3,
            'bitrix:' || NEW.id::text || ':' || NEW.status::text
          );
        END IF;
      END IF;

      RETURN NEW;
    END;
    $$;

    COMMENT ON FUNCTION public.trigger_bitrix24_sync() IS
      'Marca bitrix24_sync como pending e enfileira job bitrix_sync para o dispatcher de 1 min (etapa 218). A mudanca de status sempre devolve a linha para pending, inclusive quando ela estava reservada como processing (QA-199).';

    -- Linha presa em 'processing' (execucao morta no meio) volta para a fila. Nao
    -- toca em 'success'/'error': esses sao resultado, nao reserva.
    CREATE OR REPLACE FUNCTION public.devolver_bitrix24_sync_travado(p_idade_minutos integer DEFAULT 10)
    RETURNS integer
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $$
    DECLARE
      v_devolvidas integer;
    BEGIN
      UPDATE public.bitrix24_sync
         SET sync_status = 'pending',
             last_error  = COALESCE(last_error, 'reserva expirada: devolvido para a fila')
       WHERE sync_status = 'processing'
         AND last_synced_at < now() - make_interval(mins => p_idade_minutos);

      GET DIAGNOSTICS v_devolvidas = ROW_COUNT;
      RETURN v_devolvidas;
    END;
    $$;

    COMMENT ON FUNCTION public.devolver_bitrix24_sync_travado(integer) IS
      'Devolve para pending as linhas de bitrix24_sync presas em processing por mais tempo que o prazo (QA-199). Chamada pela edge bitrix24-process-queue antes de buscar a fila.';

    REVOKE ALL ON FUNCTION public.devolver_bitrix24_sync_travado(integer) FROM PUBLIC;
    REVOKE ALL ON FUNCTION public.devolver_bitrix24_sync_travado(integer) FROM anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.devolver_bitrix24_sync_travado(integer) TO service_role;

  END IF;
END
$qa199$;
