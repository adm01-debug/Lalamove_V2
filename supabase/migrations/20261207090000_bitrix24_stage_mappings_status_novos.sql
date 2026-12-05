-- Etapa 129: os status ASSIGNING_DRIVER e DELIVERING passaram a ser gravados em
-- lalamove_orders (lalamove-api/index.ts e lalamove-webhook/index.ts) depois que o
-- enum order_status ganhou esses valores em 20261122120000, mas a tabela de
-- mapeamento nunca recebeu as linhas. Sem linha, o fallback "NEW" jogava o negocio
-- para o inicio do funil. O código agora preserva a etapa quando falta mapeamento;
-- esta migration so completa a configuracao que o operador edita pela tela.
--
-- QUOTED nao entra: nenhum caminho de codigo grava QUOTED em lalamove_orders hoje,
-- e semear etapa para status inexistente so criaria linha morta na tabela.
--
-- Reverter (volta ao estado anterior, que e o estado correto se o código for revertido):
--   DELETE FROM public.bitrix24_stage_mappings
--    WHERE lalamove_status IN ('ASSIGNING_DRIVER', 'DELIVERING');

INSERT INTO public.bitrix24_stage_mappings (lalamove_status, bitrix_stage_id, bitrix_stage_name)
VALUES
  ('ASSIGNING_DRIVER', 'NEW', 'Novo'),
  ('DELIVERING', 'EXECUTING', 'Em Andamento')
ON CONFLICT (lalamove_status) DO NOTHING;