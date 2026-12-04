/**
 * Etapa 015 (C-014): o catalogo BR da v3 tem 14 serviceTypes, mas o enum
 * `public.vehicle_type` do banco so aceita MOTORCYCLE/CAR/VAN/TRUCK. A edge
 * de pedidos gravava o serviceType cru nessa coluna, o insert era recusado com
 * 22P02 e o erro era descartado — pedido pago na Lalamove sumia da lista.
 *
 * A regra e gravar o serviceType real em `service_type` (text com CHECK dos 14
 * valores) e derivar aqui o equivalente do enum. Mapear para o enum NAO e o
 * atalho condenado pelo auditor: nada e descartado, o tipo comercial continua
 * preservado na coluna textual.
 */

export type VehicleTypeEnum = 'MOTORCYCLE' | 'CAR' | 'VAN' | 'TRUCK';

const MAPA: Record<string, VehicleTypeEnum> = {
  LALAGO: 'MOTORCYCLE',
  LALAPRO: 'MOTORCYCLE',
  LALAGOFOUR: 'MOTORCYCLE',
  HATCHBACK: 'CAR',
  HATCHFOURH: 'CAR',
  UV_FIORINO: 'CAR',
  UV_4H: 'CAR',
  CAR: 'CAR',
  CARFOURH: 'CAR',
  VAN: 'VAN',
  VANFOURH: 'VAN',
  TRUCK330: 'TRUCK',
  TRUCK3_5T: 'TRUCK',
  TRUCK_6H: 'TRUCK',
};

/** serviceTypes que o CHECK de `lalamove_orders.service_type` aceita. */
export const SERVICE_TYPES_ACEITOS = Object.keys(MAPA);

/** Coluna `service_type`: so grava o valor do catalogo; o resto vira null. */
export function toServiceTypeColumn(serviceType: unknown): string | null {
  if (typeof serviceType !== 'string') return null;
  const s = serviceType.trim().toUpperCase();
  return SERVICE_TYPES_ACEITOS.includes(s) ? s : null;
}

/** Coluna `vehicle_type` (enum de 4). Desconhecido cai em MOTORCYCLE, que ja e o DEFAULT da coluna. */
export function toVehicleTypeEnum(serviceType: unknown): VehicleTypeEnum {
  const s = toServiceTypeColumn(serviceType);
  return (s && MAPA[s]) || 'MOTORCYCLE';
}
