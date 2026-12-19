import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, XCircle } from 'lucide-react';
import type { OrderActionsController } from './useOrderActionsController';

export function CancelOrderBox({ c }: { c: OrderActionsController }) {
  if (!c.canCancel) return null;

  if (!c.showCancel) {
    return (
      <Button
        variant="destructive"
        size="sm"
        className="gap-2"
        onClick={() => c.setShowCancel(true)}
        disabled={c.cancelMutation.isPending}
      >
        <XCircle aria-hidden="true" className="w-4 h-4" />
        Cancelar Pedido
      </Button>
    );
  }

  return (
    <div className="space-y-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
      <p className="text-sm font-medium text-foreground">Motivo do cancelamento</p>
      <Select value={c.cancelReason} onValueChange={c.setCancelReason}>
        <SelectTrigger aria-label="Motivo do cancelamento" className="w-full">
          <SelectValue placeholder="Selecione o motivo" />
        </SelectTrigger>
        <SelectContent>
          {c.cancelReasons.map((r) => (
            <SelectItem key={r.value} value={r.value}>
              {r.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <textarea
        value={c.cancelNotes}
        onChange={(e) => c.setCancelNotes(e.target.value.slice(0, 1000))}
        placeholder="Observações (opcional, máx. 1000 caracteres)"
        className="w-full min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Observações do cancelamento"
      />
      <div className="flex gap-2 justify-end">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            c.setShowCancel(false);
            c.setCancelReason('');
            c.setCancelNotes('');
          }}
        >
          Voltar
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={c.cancelMutation.isPending || !c.cancelReason}
          onClick={() =>
            c.cancelMutation.mutate({
              orderId: c.order.lalamoveId,
              reason: c.cancelReason,
              notes: c.cancelNotes,
            })
          }
        >
          {c.cancelMutation.isPending ? (
            <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
          ) : (
            <XCircle aria-hidden="true" className="w-4 h-4" />
          )}
          Confirmar Cancelamento
        </Button>
      </div>
    </div>
  );
}