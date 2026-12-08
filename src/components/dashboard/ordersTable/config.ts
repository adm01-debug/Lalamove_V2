import { Order } from '@/types';

export interface OrdersTableProps {
  orders: Order[];
  onViewDetails?: (order: Order) => void;
}

export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'success'
  | 'warning'
  | 'info'
  | 'muted'
  | 'gradient'
  | 'gradient-success'
  | 'gradient-warning'
  | 'gradient-destructive'
  | 'glow'
  | 'glow-success'
  | 'glow-destructive'
  | 'live'
  | 'pending'
  | 'inactive';

export const statusConfig: Record<string, { label: string; variant: BadgeVariant }> = {
  PENDING: { label: 'Pendente', variant: 'muted' },
  MATCHED: { label: 'Atribuído', variant: 'info' },
  ON_GOING: { label: 'Em Trânsito', variant: 'live' },
  PICKED_UP: { label: 'Coletado', variant: 'info' },
  COMPLETED: { label: 'Concluído', variant: 'success' },
  CANCELLED: { label: 'Cancelado', variant: 'destructive' },
  REJECTED: { label: 'Rejeitado', variant: 'destructive' },
  EXPIRED: { label: 'Expirado', variant: 'muted' },
  QUOTED: { label: 'Cotado', variant: 'pending' },
  ASSIGNING_DRIVER: { label: 'Atribuindo Motorista', variant: 'info' },
  DELIVERING: { label: 'Entregando', variant: 'live' },
};

// Guardian: Check for stalled drivers (> 15 min), route deviation (> 15 min delay), or missing PODs
export const getGuardianAlert = (order: Order) => {
  if (order.status === 'ON_GOING' || order.status === 'PICKED_UP') {
    if (order.stalled_threshold_minutes && order.stalled_threshold_minutes > 15) {
      return { label: 'Motorista Parado', variant: 'glow-destructive' as BadgeVariant };
    }
    if (order.route_deviation_threshold_minutes && order.route_deviation_threshold_minutes > 15) {
      return { label: 'Desvio de Rota', variant: 'glow-destructive' as BadgeVariant };
    }
  }
  if (order.status === 'COMPLETED' && order.pod_required && !order.pod_url) {
    return { label: 'Falta POD', variant: 'glow-warning' as BadgeVariant };
  }
  return null;
};

export const vehicleIcons: Record<string, string> = {
  MOTORCYCLE: '🏍️',
  CAR: '🚗',
  MPV: '🚙',
  VAN: '🚐',
  UV_FIORINO: '🚚',
  TRUCK: '🚛',
  TRUCK330: '🚛',
  TRUCK175: '🚛',
};
