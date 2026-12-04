-- Etapa 015 (C-014): o catalogo BR da Lalamove v3 tem 14 serviceTypes; o enum
-- `vehicle_type` tem 4 valores. A edge lalamove-api gravava o serviceType cru
-- nessa coluna, o insert falhava com 22P02 e o erro era descartado — pedido pago
-- na Lalamove ficava fora do banco.
--
-- A partir da correcao: `service_type` (text + CHECK dos 14, ja existente e
-- validado) guarda o tipo comercial real e `vehicle_type` recebe o equivalente
-- do enum, derivado por supabase/functions/_shared/vehicleType.ts.
--
-- Nada de dado e alterado: nao ha como reconstruir com certeza o serviceType dos
-- pedidos antigos, e inventar um seria falsear historico e cobranca.
COMMENT ON COLUMN public.lalamove_orders.vehicle_type IS
  'Categoria de veiculo do enum (4 valores), derivada do service_type por supabase/functions/_shared/vehicleType.ts. O tipo comercial real fica em service_type.';

COMMENT ON COLUMN public.lalamove_orders.service_type IS
  'serviceType BR da v3 (14 valores). vehicle_type (enum de 4) passa a ser derivado deste em supabase/functions/_shared/vehicleType.ts.';
