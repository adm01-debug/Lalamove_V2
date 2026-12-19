import { Badge } from '@/components/ui/badge';
import { Clock, DollarSign, Eye, MapPin, Navigation, Truck, User } from 'lucide-react';
import { formatCurrency, formatTime } from '@/lib/format';
import type { Order } from '@/types';
import { vehicleIcons } from './config';
import type { BadgeVariant } from './config';

// Componente de preview para Order
export function OrderPreviewCard({
  order,
  status,
}: {
  order: Order;
  status: { label: string; variant: BadgeVariant };
}) {
  return (
    <div className="space-y-4 min-w-[280px]">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
          <span className="text-2xl">{vehicleIcons[order.vehicleType] ?? '📦'}</span>
        </div>
        <div className="flex-1">
          <h4 className="font-semibold text-foreground">
            {order.internalOrderId || order.lalamoveId}
          </h4>
          <p className="text-sm text-muted-foreground">{order.customerName}</p>
        </div>
        <Badge variant={status.variant} size="sm">
          {status.label}
        </Badge>
      </div>

      {/* Route info */}
      <div className="space-y-2 p-3 rounded-lg bg-secondary/30">
        <div className="flex items-start gap-2">
          <div className="w-5 h-5 rounded-full bg-success/20 flex items-center justify-center mt-0.5">
            <Navigation aria-hidden="true" className="w-3 h-3 text-success" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground">Origem</p>
            <p title={order.pickupAddress} className="text-sm text-foreground truncate">
              {order.pickupAddress}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center mt-0.5">
            <MapPin aria-hidden="true" className="w-3 h-3 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground">Destino</p>
            <p title={order.deliveryAddress} className="text-sm text-foreground truncate">
              {order.deliveryAddress}
            </p>
          </div>
        </div>
      </div>

      {/* Details grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center gap-2 p-2 rounded-lg bg-secondary/20">
          <User aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Motorista</p>
            <p className="text-sm font-medium text-foreground truncate">
              {order.driverName || 'Não atribuído'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-secondary/20">
          <Clock aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Previsão</p>
            <p className="text-sm font-medium text-foreground">
              {order.estimatedDelivery ? formatTime(order.estimatedDelivery) : '—'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-secondary/20">
          <Truck aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Veículo</p>
            <p className="text-sm font-medium text-foreground capitalize">
              {order.vehicleType.toLowerCase()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-success/10">
          <DollarSign aria-hidden="true" className="w-4 h-4 text-success" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Valor</p>
            <p className="text-sm font-bold text-success">
              {formatCurrency(order.totalCost, order.currency)}
            </p>
          </div>
        </div>
      </div>

      {/* Footer hint */}
      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground pt-2 border-t border-border/50">
        <Eye aria-hidden="true" className="w-3 h-3" />
        <span>Clique para ver detalhes completos</span>
      </div>
    </div>
  );
}
