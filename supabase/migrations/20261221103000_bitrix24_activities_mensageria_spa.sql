-- Etapa 118 do plano de mensageria: toda mensagem do ledger
-- (`notification_messages`) vira atividade no card do SPA 1690 do Bitrix24.
--
-- Dois consertos, nenhum deles destrutivo:
--   1. `bitrix24_activities` nasceu presa ao funil de deals: `deal_id NOT NULL` e
--      nenhuma coluna para o item do SPA. O pedido que existe so no SPA 1690
--      (funil 730, `crm.item.*`) nao tinha onde ser registrado, entao o CRM
--      ficava sem historico de mensagem justamente no processo que a operacao usa.
--      `spa_id` entra nullable e `deal_id` passa a aceitar NULL; um CHECK garante
--      que a linha sempre aponta para algum card.
--   2. Idempotencia: o mesmo `notification_messages.id` nao pode gerar duas
--      atividades (job retentado, ou a edge chamada duas vezes). Indice unico
--      parcial em `notification_message_id`.
--
-- `activity_type` nao muda: a coluna e texto livre, sem CHECK, e os valores novos
-- (`driver_message`, `driver_reply`) sao escritos pela edge `bitrix24-spa-sync`.
--
-- Toda linha existente tem `deal_id` preenchido, e a coluna nova nasce vazia:
-- o CHECK e o indice unico entram sem conflito e sem reescrever a tabela.

ALTER TABLE public.bitrix24_activities
  ADD COLUMN IF NOT EXISTS spa_id integer,
  ADD COLUMN IF NOT EXISTS notification_message_id uuid
    REFERENCES public.notification_messages(id) ON DELETE CASCADE;

-- Idempotente: `DROP NOT NULL` em coluna que ja aceita NULL e no-op.
ALTER TABLE public.bitrix24_activities
  ALTER COLUMN deal_id DROP NOT NULL;

ALTER TABLE public.bitrix24_activities
  DROP CONSTRAINT IF EXISTS bitrix24_activities_card_requerido;
ALTER TABLE public.bitrix24_activities
  ADD CONSTRAINT bitrix24_activities_card_requerido
  CHECK (deal_id IS NOT NULL OR spa_id IS NOT NULL);

COMMENT ON COLUMN public.bitrix24_activities.spa_id IS
  'Id do item no SPA 1690 (mesmo valor de bitrix24_spa_sync.spa_id). Usado quando a atividade pertence ao card do funil 730 e nao a um deal.';
COMMENT ON COLUMN public.bitrix24_activities.notification_message_id IS
  'Linha de notification_messages que originou a atividade. Chave de idempotencia: uma mensagem, no maximo uma atividade.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_bitrix24_activities_notification
  ON public.bitrix24_activities (notification_message_id)
  WHERE notification_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_bitrix24_activities_spa
  ON public.bitrix24_activities (spa_id)
  WHERE spa_id IS NOT NULL;