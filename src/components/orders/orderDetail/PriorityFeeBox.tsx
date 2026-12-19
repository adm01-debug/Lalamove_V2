import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DollarSign, Loader2, Zap } from 'lucide-react';
import { maskBRLInput } from '@/lib/money';
import type { OrderActionsController } from './useOrderActionsController';

export function PriorityFeeBox({ c }: { c: OrderActionsController }) {
  if (!c.canAddPriority) return null;

  if (!c.showPriorityInput) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="gap-2"
        onClick={() => c.setShowPriorityInput(true)}
      >
        <Zap aria-hidden="true" className="w-4 h-4" />
        Adicionar bônus de prioridade
      </Button>
    );
  }

  return (
    <div className="space-y-2 rounded-md border border-warning/40 bg-warning/5 p-3">
      <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
        <Zap aria-hidden="true" className="w-4 h-4 text-warning" /> Bônus de prioridade (Lalamove v3)
      </p>
      <p className="text-xs text-muted-foreground">
        O valor deve ser <strong>maior</strong> que o atual — a Lalamove não permite reduções. Teto
        de segurança: R$ 500,00.
      </p>
      <div className="flex items-center gap-2">
        <DollarSign aria-hidden="true" className="w-4 h-4 text-muted-foreground shrink-0" />
        <Input
          placeholder="Valor (ex: 5,00)"
          value={c.priorityFee}
          onChange={(e) => c.setPriorityFee(maskBRLInput(e.target.value))}
          inputMode="numeric"
          className="w-32"
          aria-label="Valor do bônus"
        />
      </div>
      {c.priorityFee && c.priorityCheck.error && (
        <p className="text-xs text-destructive" role="alert">
          {c.priorityCheck.error}
        </p>
      )}

      <textarea
        value={c.priorityReason}
        onChange={(e) => c.setPriorityReason(e.target.value.slice(0, 200))}
        placeholder="Motivo (opcional, máx. 200 caracteres — ex.: pedido urgente do cliente)"
        className="w-full min-h-16 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Motivo do bônus"
      />
      <div className="flex gap-2 justify-end">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            c.setShowPriorityInput(false);
            c.setPriorityFee('');
            c.setPriorityReason('');
          }}
        >
          Cancelar
        </Button>
        <Button
          size="sm"
          onClick={() =>
            c.priorityMutation.mutate({
              orderId: c.order.lalamoveId,
              amount: String(c.priorityCheck.amount),
              reason: c.priorityReason,
            })
          }
          disabled={c.priorityMutation.isPending || !c.priorityCheck.valid}
        >
          {c.priorityMutation.isPending ? <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" /> : 'Confirmar bônus'}
        </Button>
      </div>
    </div>
  );
}