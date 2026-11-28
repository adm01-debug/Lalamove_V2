/**
 * Derivacao do `vehicle_type` (enum de 4 no banco) a partir do `serviceType`
 * da Lalamove v3 (14 valores, src/types/lalamove.ts:18-33).
 *
 * C-014: a edge gravava o serviceType cru em `vehicle_type`; LALAGO/LALAPRO/
 * HATCHBACK/UV/TRUCK nao existem no enum, o insert era recusado (22P02) e
 * o pedido cobrado na Lalamove ficava fora do banco. O serviceType real e
 * preservado em `lalamove_orders.service_type` (coluna text com CHECK,
 * migration 20261122120100) - nunca descartado.
 */

export type VehicleTypeEnum = 'MOTORCYCLE' | 'CAR' | 'VAN' | 'TRUCK';

/** Serviço que não está no catálogo: `vehicle_type` cai no padrão do banco. */
const PADRAO: VehicleTypeEnum = 'MOTORCYCLE';

const POR_SERVICO: Record<string, VehicleTypeEnum> = {
  // moto
  LALAGO: 'MOTORCYCLE',
  // carro de passeio / utilitário leve
  LALAPRO: 'CAR',
  LALAGOFOUR: 'CAR',
  CAR: 'CAR',
  CARFOURH: 'CAR',
  HATCHBACK: 'CAR',
  HATCHFOURH: 'CAR',
  // furgão
  UV_FIORINO: 'VAN',
  UV_4H: 'VAN',
  VAN: 'VAN',
  VANFOURH: 'VAN',
  // caminhão
  TRUCK330: 'TRUCK',
  TRUCK3_5T: 'TRUCK',
  TRUCK_6H: 'TRUCK',
};

/**
 * Mapeia o `serviceType` para o enum `vehicle_type`.
 * Nunca devolve valor fora do enum — é o que quebrava o insert.
 */
export function derivarVehicleType(serviceType: unknown): VehicleTypeEnum {
  if (typeof serviceType !== 'string') return PADRAO;
  return POR_SERVICO[serviceType.toUpperCase()] ?? PADRAO;
}

/**
 * O CHECK `lalamove_orders_service_type_chk` so aceita os 14 tipos cadastrados.
 * Guardar um valor fora da lista faria o insert ser recusado - o mesmo bug que
 * o enum causava. Fora do catalogo preservamos o dado em `metadata`, nao em
 * `service_type`.
 */
export function serviceTypePersistivel(serviceType: unknown): string | null {
  if (typeof serviceType !== 'string') return null;
  const s = serviceType.toUpperCase();
  return POR_SERVICO[s] ? s : null;
}
