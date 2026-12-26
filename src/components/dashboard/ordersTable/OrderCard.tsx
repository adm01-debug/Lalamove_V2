import { memo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { ChevronRight, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';
import { hrefDoPedido } from '@/lib/linksPedido';
import { formatCurrency, formatTime } from '@/lib/format';
import type { Order } from '@/types';
import { getGuardianAlert, statusConfig, vehicleIcons, type OpenAlertsByOrder } from './config';

interface OrderCardProps {
  order: Order;
  onViewDetails?: (order: Order) => void;
  isSelected: boolean;
  onSelect: (id: string, checked: boolean) => void;
  openAlerts?: OpenAlertsByOrder;
}

// Mobile card view for orders
function OrderCardBase({ order, onViewDetails, isSelected, onSelect, openAlerts }: OrderCardProps) {
  const status = statusConfig[order.status] || { label: order.status, variant: 'muted' as const };

  return (
    <Card
      variant="glass"
      hover="lift"
      className={cn(
        'overflow-hidden cursor-pointer active:scale-[0.98] transition-all touch-manipulation relative',
        isSelected && 'ring-2 ring-primary border-primary/50 bg-primary/5 shadow-lg',
      )}
      onClick={() => onViewDetails?.(order)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onViewDetails?.(order);
        }
      }}
    >
      <div className="absolute top-3 left-3 z-10">
        <Checkbox
          checked={isSelected}
          aria-label={`Selecionar pedido ${order.internalOrderId || order.lalamoveId}`}
          onClick={(e) => e.stopPropagation()}
          onCheckedChange={(checked) => onSelect(order.id, checked as boolean)}
          className="rounded-md border-primary/20 data-[state=checked]:bg-primary"
        />
      </div>
      <CardContent className="p-3 sm:p-4 pl-10 sm:pl-12">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <span className="text-xl sm:text-2xl flex-shrink-0">
              {vehicleIcons[order.vehicleType] ?? '📦'}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <Link
                  to={hrefDoPedido(order)}
                  onClick={(e) => e.stopPropagation()}
                  className="font-mono text-xs sm:text-sm font-medium text-foreground truncate max-w-[100px] sm:max-w-none hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                  title="Abrir o pedido (Ctrl+clique abre em nova aba)"
                >
                  {order.internalOrderId || order.lalamoveId}
                </Link>
                <div className="flex gap-1">
                  <Badge
                    variant={status.variant}
                    size="sm"
                    dot={order.status === 'ON_GOING'}
                    pulse={order.status === 'ON_GOING'}
                    className="text-xs sm:text-xs"
                  >
                    {status.label}
                  </Badge>
                  {getGuardianAlert(order, openAlerts) && (
                    <Badge
                      variant={getGuardianAlert(order, openAlerts)!.variant}
                      size="sm"
                      pulse
                      className="text-xs sm:text-xs"
                    >
                      {getGuardianAlert(order, openAlerts)!.label}
                    </Badge>
                  )}
                </div>
              </div>
              <p className="text-xs sm:text-xs text-muted-foreground truncate mt-0.5">
                {order.customerName}
              </p>
            </div>
          </div>
          <ChevronRight aria-hidden="true" className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground flex-shrink-0" />
        </div>

        <div className="mt-2.5 sm:mt-3 pt-2.5 sm:pt-3 border-t border-border/30 flex items-center justify-between text-xs sm:text-xs text-muted-foreground gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            {order.estimatedDelivery && (
              <div className="flex items-center gap-1 shrink-0">
                <Clock aria-hidden="true" className="w-3 h-3" />
                <span>{formatTime(order.estimatedDelivery)}</span>
              </div>
            )}
            {order.driverName && (
              <div className="flex items-center gap-1 min-w-0">
                <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-secondary flex items-center justify-center text-xs sm:text-xs font-medium shrink-0">
                  {order.driverName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <span
                  title={order.driverName.split(' ')[0]}
                  className="truncate max-w-[60px] sm:max-w-[80px]"
                >
                  {order.driverName.split(' ')[0]}
                </span>
              </div>
            )}
          </div>
          <span className="font-medium text-foreground shrink-0">
            {formatCurrency(order.totalCost, order.currency)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function guardianAlertKey(openAlerts: OpenAlertsByOrder | undefined, orderId: string): string {
  return [...(openAlerts?.get(orderId) ?? [])].sort().join('|');
}

/**
 * FE-091: `openAlerts` e recriado a cada render do pai (useMemo sobre o array
 * de alertas), entao comparar por referencia anularia o memo. A comparacao
 * pelos tipos de alerta daquele pedido mantem o cartao intacto enquanto o
 * pedido nao ganhar alerta novo. `onSelect` e estavel no OrdersTable (setState
 * funcional dentro de useCallback).
 */
export const OrderCard = memo(OrderCardBase, (prev, next) => {
  if (prev.isSelected !== next.isSelected) return false;
  if (prev.order !== next.order) return false;
  if (prev.onViewDetails !== next.onViewDetails) return false;
  if (prev.onSelect !== next.onSelect) return false;
  return (
    guardianAlertKey(prev.openAlerts, prev.order.id) ===
    guardianAlertKey(next.openAlerts, next.order.id)
  );
});
