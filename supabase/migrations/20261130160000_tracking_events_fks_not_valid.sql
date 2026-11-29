-- Etapa 099 (M-020): a reparticionagem de 2026-05-16 refez `tracking_events` do
-- zero e so a PK voltou; nenhuma FK sobrou. Sem elas, um erro de codigo grava a
-- trilha de GPS num pedido/motorista inexistente e o mapa so mostra trajeto
-- vazio, e apagar um pedido deixa as posicoes dele no banco para sempre.
--
-- Producao hoje: 216 linhas, 0 orfaos em `lalamove_orders` e em `drivers`.
-- `order_id`/`driver_id` continuam NULLABLE de proposito (o inbound de
-- mensagens grava evento sem pedido associado).
--
-- NOT VALID aqui e VALIDATE em arquivo separado (mesmo par de
-- 20261122120100_lalamove_integration_columns.sql + 20261122120300): assim a
-- migration nao varre as 10 particoes segurando escrita de rastreamento.

ALTER TABLE public.tracking_events
  ADD CONSTRAINT tracking_events_order_id_fkey
  FOREIGN KEY (order_id) REFERENCES public.lalamove_orders(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE public.tracking_events
  ADD CONSTRAINT tracking_events_driver_id_fkey
  FOREIGN KEY (driver_id) REFERENCES public.drivers(id) ON DELETE SET NULL NOT VALID;
