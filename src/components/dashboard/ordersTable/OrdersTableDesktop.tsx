import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { HoverPreview } from '@/components/ui/hover-preview';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Clock, Eye, MapPin, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { hrefDoPedido } from '@/lib/linksPedido';
import { formatCurrency, formatTime } from '@/lib/format';
import { buildOpenAlertsByOrder, getGuardianAlert, statusConfig, vehicleIcons } from './config';
import type { OrdersTableProps } from './config';
import type { Order } from '@/types';
import { OrderPreviewCard } from './OrderPreviewCard';
import { memo, useMemo } from 'react';
import { Link } from 'react-router-dom';

export interface DesktopProps extends OrdersTableProps {
  selectedIds: Set<string>;
  onToggleSelect: (id: string, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
  isAllSelected: boolean;
}

interface OrderRowProps {
  order: Order;
  index: number;
  isSelected: boolean;
  guardianAlert: ReturnType<typeof getGuardianAlert>;
  onToggleSelect: (id: string, checked: boolean) => void;
  onViewDetails?: (order: Order) => void;
}

/**
 * Linha da tabela isolada em componente memoizado: marcar/desmarcar ou receber
 * alerta novo redesenha só a linha afetada, não a tabela inteira.
 */
const OrderRow = memo(function OrderRow({
  order,
  index,
  isSelected,
  guardianAlert,
  onToggleSelect,
  onViewDetails,
}: OrderRowProps) {
  const status = statusConfig[order.status] || {
    label: order.status,
    variant: 'muted' as const,
  };
  return (
    <tr
      key={order.id}
      className={cn(
        'border-b border-border/50 hover:bg-secondary/20 transition-colors animate-fade-in cursor-pointer',
        isSelected && 'bg-primary/5 hover:bg-primary/10',
      )}
      style={{ animationDelay: `${Math.min(index, 19) * 50}ms` }}
      onClick={() => onToggleSelect(order.id, !isSelected)}
      tabIndex={0}
      aria-selected={isSelected}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggleSelect(order.id, !isSelected);
        }
      }}
    >
      <td className="p-4" onClick={(e) => e.stopPropagation()}>
        <Checkbox
          checked={isSelected}
          // Sem nome, o leitor de tela anuncia so "caixa de selecao, nao marcada"
          // em cada linha: nao da para saber qual pedido se esta selecionando antes
          // de uma acao em lote. WCAG 4.1.2.
          aria-label={`Selecionar pedido ${order.internalOrderId || order.lalamoveId}`}
          onCheckedChange={(checked) => onToggleSelect(order.id, checked as boolean)}
          className="rounded-md border-primary/20"
        />
      </td>
      <td className="p-4">
        <HoverPreview
          delay={400}
          side="right"
          align="start"
          trigger={
            <div className="flex items-center gap-3 cursor-pointer">
              <span className="text-xl">{vehicleIcons[order.vehicleType] ?? '📦'}</span>
              <div>
                <Link
                  to={hrefDoPedido(order)}
                  className="font-medium text-foreground font-mono text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                  onClick={(e) => e.stopPropagation()}
                  title="Abrir o pedido (Ctrl+clique abre em nova aba)"
                >
                  {order.internalOrderId || order.lalamoveId}
                </Link>
                <p className="text-xs text-muted-foreground">{order.customerName}</p>
              </div>
            </div>
          }
          preview={<OrderPreviewCard order={order} status={status} />}
        />
      </td>
      <td className="p-4">
        <div className="flex flex-col gap-1 items-start">
          <div className="flex gap-1 items-center">
            <Badge
              variant={status.variant}
              dot={order.status === 'ON_GOING'}
              pulse={order.status === 'ON_GOING'}
            >
              {status.label}
            </Badge>
            {order.autoNotifySupplier && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge
                    variant="outline"
                    size="sm"
                    className="px-1 border-primary/20 text-primary"
                  >
                    <MessageSquare aria-hidden="true" className="w-3 h-3" />
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>Notificação Automática Ativa</TooltipContent>
              </Tooltip>
            )}
          </div>
          {guardianAlert && (
            <Badge
              variant={guardianAlert.variant}
              size="sm"
              pulse
              className="animate-in fade-in slide-in-from-top-1"
            >
              {guardianAlert.label}
            </Badge>
          )}
        </div>
      </td>
      <td className="p-4 hidden lg:table-cell">
        {order.driverName ? (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-medium">
              {order.driverName
                .split(' ')
                .map((n: string) => n[0])
                .join('')
                .slice(0, 2)}
            </div>
            <span className="text-sm text-foreground">{order.driverName}</span>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
      </td>
      <td className="p-4 hidden xl:table-cell">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin aria-hidden="true" className="w-4 h-4 flex-shrink-0" />
          <span title={order.deliveryAddress} className="truncate max-w-[200px]">
            {order.deliveryAddress}
          </span>
        </div>
      </td>
      <td className="p-4">
        {order.estimatedDelivery ? (
          <div className="flex items-center gap-1.5 text-sm">
            <Clock aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
            <span className="text-foreground font-medium">
              {formatTime(order.estimatedDelivery)}
            </span>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
      </td>
      <td className="p-4">
        <span className="text-sm font-medium text-foreground">
          {formatCurrency(order.totalCost, order.currency)}
        </span>
      </td>
      <td className="p-4 text-right">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Ver detalhes do pedido"
          className="min-h-11 min-w-11 md:h-10 md:w-10"
          onClick={(e) => {
            e.stopPropagation();
            onViewDetails?.(order);
          }}
        >
          <Eye aria-hidden="true" className="w-4 h-4" />
        </Button>
      </td>
    </tr>
  );
});

export function OrdersTableDesktop({
  orders,
  onViewDetails,
  alerts,
  selectedIds,
  onToggleSelect,
  onToggleAll,
  isAllSelected,
}: DesktopProps) {
  const openAlerts = useMemo(() => buildOpenAlertsByOrder(alerts ?? []), [alerts]);
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border bg-secondary/30">
            <th scope="col" className="p-4 w-[40px]">
              <Checkbox
                checked={isAllSelected}
                aria-label="Selecionar todos os pedidos da página"
                onCheckedChange={(checked) => onToggleAll(checked as boolean)}
                className="rounded-md border-primary/20"
              />
            </th>
            <th scope="col" className="text-left p-4 text-sm font-medium text-muted-foreground">
              Pedido
            </th>
            <th scope="col" className="text-left p-4 text-sm font-medium text-muted-foreground">
              Status
            </th>
            <th
              scope="col"
              className="text-left p-4 text-sm font-medium text-muted-foreground hidden lg:table-cell"
            >
              Motorista
            </th>
            <th
              scope="col"
              className="text-left p-4 text-sm font-medium text-muted-foreground hidden xl:table-cell"
            >
              Destino
            </th>
            <th scope="col" className="text-left p-4 text-sm font-medium text-muted-foreground">
              ETA
            </th>
            <th scope="col" className="text-left p-4 text-sm font-medium text-muted-foreground">
              Valor
            </th>
            <th scope="col" className="text-right p-4 text-sm font-medium text-muted-foreground">
              Ações
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order, index) => {
            const isSelected = selectedIds.has(order.id);
            return (
              <OrderRow
                key={order.id}
                order={order}
                index={index}
                isSelected={isSelected}
                guardianAlert={getGuardianAlert(order, openAlerts)}
                onToggleSelect={onToggleSelect}
                onViewDetails={onViewDetails}
              />
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
