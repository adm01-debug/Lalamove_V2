-- Etapa 099 (M-020): a reparticionagem de 2026-05-16 refez `tracking_events` do
-- zero e so a PK voltou; nenhuma FK sobrou. Sem elas, um erro de codigo grava a
-- trilha de GPS num pedido/motorista inexistente e o mapa so mostra trajeto
-- vazio, e apagar um pedido deixa as posicoes dele no banco para sempre.
--
-- Producao hoje: 216 linhas, 0 orfaos em `lalamove_orders` e em `drivers`.
-- `order_id`/`driver_id` continuam NULLABLE de proposito (o inbound de
-- mensagens grava evento sem pedido associado).
--
-- NOT VALID + VALIDATE nao existe para FK em tabela particionada
-- ("This feature is not yet supported on partitioned tables"), entao aqui a FK
-- e criada ja validada. Testado em producao dentro de BEGIN/ROLLBACK antes de
-- abrir a PR (as duas constraints entram, convalidated = true).

ALTER TABLE public.tracking_events
  ADD CONSTRAINT tracking_events_order_id_fkey
  FOREIGN KEY (order_id) REFERENCES public.lalamove_orders(id) ON DELETE CASCADE;

ALTER TABLE public.tracking_events
  ADD CONSTRAINT tracking_events_driver_id_fkey
  FOREIGN KEY (driver_id) REFERENCES public.drivers(id) ON DELETE SET NULL;
