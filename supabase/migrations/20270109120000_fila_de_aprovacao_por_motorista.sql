-- Item F-9: a reavaliacao que o app dispara depois de um incidente chama
-- `evaluate-driver` com `{driverId, triggeredBy:'MANUAL'}` — sem pedido. Quando
-- o risco resultante pede aprovacao manual, `evaluate-driver` so criava fila e
-- alerta quando havia `orderId` (index.ts:555), entao o incidente grave subia o
-- risco do motorista e ninguem ficava sabendo: a decisao de revisao se perdia.
--
-- `order_id` era NOT NULL na fila, e e o unico motivo de a guarda existir. Um
-- motorista pode ser posto em revisao sem pedido (incidente, blacklist, score);
-- o pedido passa a ser opcional e quem consulta a fila ve o motorista em
-- `driver_id`, que continua obrigatorio.
--
-- Reverter (perde a linha sem pedido, entao apague antes):
--   DELETE FROM public.driver_approval_queue WHERE order_id IS NULL;
--   ALTER TABLE public.driver_approval_queue ALTER COLUMN order_id SET NOT NULL;

ALTER TABLE public.driver_approval_queue
  ALTER COLUMN order_id DROP NOT NULL;

COMMENT ON COLUMN public.driver_approval_queue.order_id IS
  'Pedido que motivou a revisao. NULL quando a revisao veio do proprio motorista (incidente, score), sem pedido associado.';

-- Guarda: a fila sem pedido precisa ser localizavel por motorista, senao a tela
-- de aprovacoes varre a tabela inteira. Indice parcial porque a maioria das
-- linhas antigas tem pedido.
CREATE INDEX IF NOT EXISTS idx_driver_approval_queue_sem_pedido
  ON public.driver_approval_queue (driver_id, requested_at DESC)
  WHERE order_id IS NULL;
