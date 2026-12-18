import { toServiceTypeColumn, toVehicleTypeEnum, type VehicleTypeEnum } from '../_shared/vehicleType.ts';

// Item 552 (AI-3.6): o DRIVER_ASSIGNED criava todo motorista novo como
// MOTORCYCLE e sem placa, mesmo quando o pedido era de VAN/TRUCK e o proprio
// evento trazia `driverPlate`/`driverPhoto` (normalizados em _shared/lalamove/
// webhook-payload.ts). Estas funcoes puras decidem o veiculo e os dados do
// motorista a partir do pedido local e do evento.

export interface DadosMotoristaDoEvento {
  vehicleType: VehicleTypeEnum | null;
  plate: string | null;
  photoUrl: string | null;
}

export interface PedidoParaVeiculo {
  service_type?: unknown;
  vehicle_type?: unknown;
}

function textoOuNulo(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t === '' ? null : t;
}

const ENUM_VEICULO = new Set(['MOTORCYCLE', 'CAR', 'VAN', 'TRUCK']);

/** Tipo de veiculo do pedido, na ordem: service_type do catalogo BR, vehicle_type ja gravado, serviceType do evento. */
export function veiculoDoEvento(
  evento: Record<string, unknown> | null | undefined,
  pedido?: PedidoParaVeiculo | null,
): VehicleTypeEnum | null {
  const service = toServiceTypeColumn(pedido?.service_type) ??
    toServiceTypeColumn(evento?.serviceType ?? evento?.service_type);
  if (service) return toVehicleTypeEnum(service);
  const vt = typeof pedido?.vehicle_type === 'string' ? pedido.vehicle_type.trim().toUpperCase() : '';
  if (ENUM_VEICULO.has(vt)) return vt as VehicleTypeEnum;
  return null;
}

export function dadosMotoristaDoEvento(
  evento: Record<string, unknown> | null | undefined,
  pedido?: PedidoParaVeiculo | null,
): DadosMotoristaDoEvento {
  const data = evento ?? {};
  return {
    vehicleType: veiculoDoEvento(data, pedido),
    plate: textoOuNulo(data.driverPlate ?? data.plateNumber ?? data.vehiclePlate),
    photoUrl: textoOuNulo(data.driverPhoto ?? data.photo ?? data.driverPhotoUrl),
  };
}
