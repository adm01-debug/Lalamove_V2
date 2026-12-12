-- Etapa 131 do plano de mensageria: a conversa do pedido (aba "Comunicacao")
-- sai do polling de 30s e passa a atualizar em tempo real. `notification_messages`
-- e o ledger global de mensagens; o front escuta filtrando por `order_id`, o que
-- exige REPLICA IDENTITY FULL para o filtro do Supabase Realtime.

ALTER TABLE public.notification_messages REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notification_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_messages;
  END IF;
END $$;