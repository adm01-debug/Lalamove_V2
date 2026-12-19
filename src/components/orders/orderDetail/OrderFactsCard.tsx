import { Badge } from '@/components/ui/badge';
import { Clock, Package } from 'lucide-react';
import { formatCurrency, formatDateTime } from '@/lib/format';
import type { Order } from './tipos';

export function OrderFactsCard({ order }: { order: Order }) {
  return (
    <>
      {/* Order Details */}
      <div className="glass-card p-4 rounded-lg">
        <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
          <Package aria-hidden="true" className="w-4 h-4" />
          Detalhes do Pedido
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Agendado para</p>
            <p className="text-sm text-foreground flex items-center gap-1 mt-1">
              <Clock aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
              {formatDateTime(order.scheduledAt)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Valor</p>
            <p className="text-lg font-semibold text-foreground mt-1">
              {formatCurrency(order.totalCost, order.currency)}
            </p>
          </div>
          {order.estimatedDelivery && (
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">
                Previsão de Entrega
              </p>
              <p className="text-sm text-foreground mt-1">
                {formatDateTime(order.estimatedDelivery)}
              </p>
            </div>
          )}
          {order.actualDelivery && (
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Entrega Real</p>
              <p className="text-sm text-foreground mt-1">{formatDateTime(order.actualDelivery)}</p>
            </div>
          )}
        </div>
      </div>

      {/* Tags */}
      {order.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {order.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </div>
      )}
    </>
  );
}
