-- Etapa 131 (M-052): a fila de aprovacoes passa a ter UMA linha pendente por
-- motorista e pedido.
--
-- Causa: `evaluate-driver` insere uma linha PENDING a cada DRIVER_ASSIGNED /
-- DRIVER_CHANGED / reavaliacao vinda do `job-worker`, e a tabela so tinha a PK.
-- Trocar de motorista no mesmo pedido (ou apenas reenviar o evento) enchia a fila
-- com copias do mesmo par: contador de pendencias inflado, tempo de espera
-- distorcido e um gestor podia aprovar uma copia deixando outra pendente.
--
-- A trava e um indice unico PARCIAL: vale so para linhas PENDING. Linhas ja
-- decididas (APPROVED/REJECTED) continuam livres, entao o historico e o "desfazer"
-- do painel seguem funcionando e uma nova avaliacao depois de uma decisao pode
-- abrir nova solicitacao.
CREATE UNIQUE INDEX IF NOT EXISTS uq_driver_approval_queue_pendente
  ON public.driver_approval_queue (driver_id, order_id)
  WHERE status = 'PENDING';

COMMENT ON INDEX public.uq_driver_approval_queue_pendente IS
  'Etapa 131: impede solicitacao de aprovacao duplicada para o mesmo motorista e pedido.';
