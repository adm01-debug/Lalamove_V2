-- ============================================================================
-- Etapa 218 — a fila do Bitrix24 passa a ser drenada automaticamente
--
-- Problema: o trigger trigger_bitrix24_sync() marcava a linha em
-- bitrix24_sync como 'pending' a cada mudanca de status do pedido, mas nenhum
-- cron nem worker liava essa tabela. O unico dreno era o botao "Processar
-- fila" em src/pages/Bitrix24Page.tsx:24 — ou seja, o CRM ficava desatualizado
-- entre um clique e outro, sem aviso, e a fila acumulava 'pending' antigos.
--
-- Causa raiz: a fila nasceu como tabela de estado, sem produtor de trabalho.
-- O dispatcher generico (job_queue + process_job_queue) foi criado depois
-- (20261122120200 / 20261122140000, cron 'process-job-queue' de 1 min), mas
-- o trigger do Bitrix nunca foi ligado nele.
--
-- Correcao: depois de marcar 'pending', o trigger enfileira um job do tipo
-- 'bitrix_sync' via add_job(). O tipo ja e aceito pelos CHECK de job_queue
-- (20261122120200:53) e o dispatcher de 1 min ja existe, entao o trigger
-- herda retry/backoff e observabilidade (job_queue_processing_log) sem cron
-- novo. A chave de dedup carrega order_id + status: duas mudancas para o
-- mesmo status nao duplicam job, mas COMPLETED -> FINISHED gera dois jobs,
-- porque o segundo status precisa chegar ao CRM.
--
-- O INSERT em bitrix24_sync continua: ele e o contrato lido pela edge
-- bitrix24-process-queue (index.ts:44) e pela tela. O job apenas aciona.
--
-- Reversao: reexecutar a definicao anterior de trigger_bitrix24_sync(), que
-- esta em 20251224183135_7bee6f7f-f6a0-4c50-8a8e-e08a57ff2b25.sql. O job
-- enfileirado a mais e inofensivo (o dispatcher nao encontra 'pending' e
-- completa sem efeito).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.trigger_bitrix24_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sync_record    RECORD;
  v_deal_id      integer;
  v_sync_status  text;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    SELECT * INTO sync_record FROM bitrix24_sync WHERE order_id = NEW.id LIMIT 1;

    IF sync_record IS NOT NULL OR NEW.bitrix24_deal_id IS NOT NULL THEN
      v_deal_id := COALESCE(sync_record.deal_id, NEW.bitrix24_deal_id);
      v_sync_status := COALESCE(sync_record.sync_status, 'pending');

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
  'Marca bitrix24_sync como pending e enfileira job bitrix_sync para o dispatcher de 1 min (etapa 218).';