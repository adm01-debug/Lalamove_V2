import { forwardRef, useState, useMemo, useCallback } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChevronRight, Package } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { BatchActionsToolbar } from './BatchActionsToolbar';
import { OrderCard } from './ordersTable/OrderCard';
import { OrdersTableDesktop } from './ordersTable/OrdersTableDesktop';
import { buildOpenAlertsByOrder, type OrdersTableProps } from './ordersTable/config';

export type { OrdersTableProps } from './ordersTable/config';

export const OrdersTable = forwardRef<HTMLDivElement, OrdersTableProps>(function OrdersTable(
  { orders, onViewDetails, alerts },
  ref,
) {
  const isMobile = useIsMobile();
  const openAlerts = useMemo(() => buildOpenAlertsByOrder(alerts ?? []), [alerts]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const handleToggleSelect = useCallback((id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const newSelected = new Set(prev);
      if (checked) {
        newSelected.add(id);
      } else {
        newSelected.delete(id);
      }
      return newSelected;
    });
  }, []);

  const handleToggleAll = useCallback(
    (checked: boolean) => {
      setSelectedIds(checked ? new Set(orders.map((o) => o.id)) : new Set());
    },
    [orders],
  );

  const selectedOrders = useMemo(
    () => orders.filter((o) => selectedIds.has(o.id)),
    [orders, selectedIds],
  );

  const isAllSelected = orders.length > 0 && selectedIds.size === orders.length;

  if (orders.length === 0) {
    return (
      <div className="glass-card rounded-xl overflow-hidden" ref={ref}>
        <div className="p-3 sm:p-4 border-b border-border">
          <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm sm:text-base">
            <Package aria-hidden="true" className="w-4 h-4" />
            Pedidos Recentes
          </h3>
        </div>
        <div className="p-6 sm:p-8 text-center">
          <Package aria-hidden="true" className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-3 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Nenhum pedido recente</p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl overflow-hidden relative" ref={ref}>
      <div className="p-3 sm:p-4 border-b border-border flex items-center justify-between">
        <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm sm:text-base">
          <Package aria-hidden="true" className="w-4 h-4" />
          <span className="hidden xs:inline">Pedidos Recentes</span>
          <span className="xs:hidden">Pedidos</span>
        </h3>
        <div className="flex items-center gap-2">
          {selectedIds.size > 0 && (
            <Badge variant="glow" size="sm" className="animate-in zoom-in">
              {selectedIds.size} selecionado(s)
            </Badge>
          )}
          <Badge variant="secondary" size="sm">
            {orders.length}
          </Badge>
        </div>
      </div>

      {isMobile ? (
        <div className="p-2 sm:p-3 space-y-2 sm:space-y-3">
          {orders.slice(0, 5).map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onViewDetails={onViewDetails}
              isSelected={selectedIds.has(order.id)}
              onSelect={handleToggleSelect}
              openAlerts={openAlerts}
            />
          ))}
          {orders.length > 5 && (
            <Button variant="ghost" className="w-full text-muted-foreground text-sm h-10">
              Ver mais {orders.length - 5} pedidos
              <ChevronRight aria-hidden="true" className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      ) : (
        <OrdersTableDesktop
          orders={orders}
          alerts={alerts}
          onViewDetails={onViewDetails}
          selectedIds={selectedIds}
          onToggleSelect={handleToggleSelect}
          onToggleAll={handleToggleAll}
          isAllSelected={isAllSelected}
        />
      )}

      <BatchActionsToolbar
        selectedOrders={selectedOrders}
        onClear={() => setSelectedIds(new Set())}
      />
    </div>
  );
});
