import type { OrderStatus } from '@/types';

export const statusConfig: Record<
  OrderStatus,
  { label: string; variant: 'success' | 'warning' | 'destructive' | 'info' | 'muted' }
> = {
  PENDING: { label: 'Pendente', variant: 'muted' },
  MATCHED: { label: 'Atribuído', variant: 'info' },
  ON_GOING: { label: 'Em Trânsito', variant: 'warning' },
  PICKED_UP: { label: 'Coletado', variant: 'info' },
  COMPLETED: { label: 'Concluído', variant: 'success' },
  CANCELLED: { label: 'Cancelado', variant: 'destructive' },
  REJECTED: { label: 'Rejeitado', variant: 'destructive' },
  EXPIRED: { label: 'Expirado', variant: 'muted' },
  QUOTED: { label: 'Cotado', variant: 'muted' },
  ASSIGNING_DRIVER: { label: 'Atribuindo Motorista', variant: 'info' },
  DELIVERING: { label: 'Entregando', variant: 'warning' },
};

/**
 * Item 555: um icone por `SERVICE_TYPES` de `@/types/lalamove` (os 14 servicos
 * que a Lalamove Brasil realmente vende). As chaves antigas ficam como apelido
 * porque `orders.vehicle_type` no banco so conhece MOTORCYCLE/CAR/VAN/TRUCK,
 * e os dados historicos usam esses valores.
 */
export const vehicleIcons: Record<string, string> = {
  // Os 14 servicos do catalogo
  LALAGO: '🏍️',
  LALAPRO: '🛵',
  LALAGOFOUR: '🛵',
  CAR: '🚗',
  CARFOURH: '🚗',
  HATCHBACK: '🚙',
  HATCHFOURH: '🚙',
  UV_FIORINO: '🚐',
  UV_4H: '🚐',
  VAN: '🚚',
  VANFOURH: '🚚',
  TRUCK330: '🚛',
  TRUCK3_5T: '🚛',
  TRUCK_6H: '🚛',
  // Apelidos legados (dados antigos e o CHECK de orders.vehicle_type)
  MOTORCYCLE: '🏍️',
  MPV: '🚙',
  TRUCK: '🚛',
  TRUCK175: '🚛',
};

/** Ícone do veículo/serviço; cai no carro quando o valor é desconhecido. */
export function iconeDoVeiculo(tipo?: string | null): string {
  return (tipo && vehicleIcons[tipo]) || '🚗';
}
