-- Etapa 099 (M-020): `tracking_events` perdeu a chave primaria e as duas chaves
-- estrangeiras quando foi particionada em 20260516114956. Sem elas o historico
-- de GPS aceita pedido e motorista inexistentes e, ao apagar um pedido, as
-- posicoes dele ficam no banco para sempre (dado pessoal de localizacao sem dono).
--
-- Medido em producao antes de aplicar (2026-12-05): 216 linhas, 0 orfaos em
-- order_id e 0 em driver_id. A PK (id, created_at) ja existia; faltavam as FKs.
--
-- NOT VALID nao e aceito em tabela particionada (Postgres: "This feature is not
-- yet supported on partitioned tables"), entao as FKs entram ja validadas. Como
-- nao ha orfao, a validacao e uma varredura de 216 linhas — sem risco de lock
-- longo. O lock_timeout existe para falhar rapido em vez de enfileirar escritas.
SET lock_timeout = '4s';

ALTER TABLE public.tracking_events
  ADD CONSTRAINT tracking_events_order_id_fkey
  FOREIGN KEY (order_id) REFERENCES public.lalamove_orders(id) ON DELETE CASCADE;

ALTER TABLE public.tracking_events
  ADD CONSTRAINT tracking_events_driver_id_fkey
  FOREIGN KEY (driver_id) REFERENCES public.drivers(id) ON DELETE CASCADE;

-- order_id/driver_id continuam NULLABLE de proposito: o webhook grava evento sem
-- pedido associado (inbound-actions.ts:84) e a reparticionagem removeu o NOT NULL
-- por esse motivo. Nao recolocar.