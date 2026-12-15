import type { Alert, AlertType, Order } from '@/types';

export interface OrdersTableProps {
  orders: Order[];
  onViewDetails?: (order: Order) => void;
  /** Alertas abertos do painel: o selo de Guardian vem do alerta real, nao do limiar configurado. */
  alerts?: Alert[];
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

export type OpenAlertsByOrder = ReadonlyMap<string, ReadonlySet<AlertType>>;

/**
 * Indexa os alertas abertos por pedido. `stalled_threshold_minutes` e
 * `route_deviation_threshold_minutes` sao LIMIARES configurados, nao o desvio medido:
 * compara-los com 15 marcava pedido parado/desviado sem nada ter acontecido (e deixava
 * de marcar quando o limiar configurado era menor). Quem mede parada e desvio e o
 * pipeline de alertas — o selo le o alerta aberto.
 */
export function buildOpenAlertsByOrder(alerts: readonly Alert[]): OpenAlertsByOrder {
  const byOrder = new Map<string, Set<AlertType>>();
  for (const alert of alerts) {
    if (!alert.orderId || alert.acknowledgedAt) continue;
    const types = byOrder.get(alert.orderId) ?? new Set<AlertType>();
    types.add(alert.type);
    byOrder.set(alert.orderId, types);
  }
  return byOrder;
}

// Guardian: stalled driver / route deviation (from open alerts) or missing POD
export const getGuardianAlert = (order: Order, openAlerts?: OpenAlertsByOrder) => {
  if (order.status === 'ON_GOING' || order.status === 'PICKED_UP') {
    const types = openAlerts?.get(order.id);
    if (types?.has('DRIVER_STOPPED')) {
      return { label: 'Motorista Parado', variant: 'glow-destructive' as BadgeVariant };
    }
    if (types?.has('ROUTE_DEVIATION')) {
      return { label: 'Desvio de Rota', variant: 'glow-destructive' as BadgeVariant };
    }
  }
  if (order.status === 'COMPLETED' && order.requiresPod && !order.podReceived) {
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
