import { Button } from '@/components/ui/button';
import { Shield } from 'lucide-react';
import { CancelOrderBox } from './CancelOrderBox';
import { ChangeDriverBox } from './ChangeDriverBox';
import { EditOrderBox } from './EditOrderBox';
import { FleetActionsBox } from './FleetActionsBox';
import { PriorityFeeBox } from './PriorityFeeBox';
import { useOrderActionsController } from './useOrderActionsController';
import type { Order } from '@/types';

export function OrderActions({
  order,
  onOpenChange,
}: {
  order: Order;
  onOpenChange: (open: boolean) => void;
}) {
  const c = useOrderActionsController(order, onOpenChange);

  return (
    <div className="flex flex-col gap-3 pt-4 border-t border-border/50">
      {/* Bloco B — janela de operações (previne ERR_ORDER_EDIT/ERR_CANCELLATION). */}
      {!c.isTerminal &&
        (!c.editVerdict.allowed ||
          !c.canCancel ||
          !c.priorityVerdict.allowed ||
          !c.changeDriverVerdict.allowed) && (
        <div className="rounded-md border border-border/50 bg-muted/40 p-3 space-y-1">
          <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <Shield aria-hidden="true" className="w-3.5 h-3.5 text-muted-foreground" />
            Operações indisponíveis neste status
          </p>
          {!c.editVerdict.allowed && (
            <p className="text-xs text-muted-foreground">Editar: {c.editVerdict.reason}</p>
          )}
          {!c.canCancel && (
            <p className="text-xs text-muted-foreground">Cancelar: {c.cancelVerdict.reason}</p>
          )}
          {!c.priorityVerdict.allowed && (
            <p className="text-xs text-muted-foreground">Bônus: {c.priorityVerdict.reason}</p>
          )}
          {!c.changeDriverVerdict.allowed && (
            <p className="text-xs text-muted-foreground">
              Trocar motorista: {c.changeDriverVerdict.reason}
            </p>
          )}
        </div>
      )}

      <EditOrderBox c={c} />
      <PriorityFeeBox c={c} />
      <ChangeDriverBox c={c} />
      <FleetActionsBox c={c} />
      <CancelOrderBox c={c} />

      <div className="flex justify-between items-center">
        <div />
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Fechar
        </Button>
      </div>
    </div>
  );
}