import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, User } from 'lucide-react';
import { reasonLabel } from '@/lib/lalamoveReasons';
import type { OrderActionsController } from './useOrderActionsController';

export function ChangeDriverBox({ c }: { c: OrderActionsController }) {
  if (!c.canChangeDriver) return null;

  if (!c.showChangeDriver) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="gap-2"
        onClick={() => c.setShowChangeDriver(true)}
      >
        <User aria-hidden="true" className="w-4 h-4" />
        Trocar Motorista
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <User aria-hidden="true" className="w-4 h-4 text-muted-foreground shrink-0" />
      <Select value={c.changeDriverReason} onValueChange={c.setChangeDriverReason}>
        <SelectTrigger aria-label="Motivo da troca de motorista" className="w-64">
          <SelectValue placeholder="Selecione o motivo" />
        </SelectTrigger>
        <SelectContent>
          {c.changeDriverReasons.map((r) => (
            <SelectItem key={r.value} value={r.value}>
              {r.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            size="sm"
            variant="destructive"
            disabled={c.changeDriverMutation.isPending || !c.changeDriverReason}
          >
            {c.changeDriverMutation.isPending ? (
              <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
            ) : (
              'Confirmar Troca'
            )}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Trocar motorista</AlertDialogTitle>
            {/* UX-130/UX-138: o operador precisa ver o que muda antes de
                confirmar — pedido, quem sai, motivo escolhido e o que acontece
                depois (motorista novo, mesmo valor, sem desfazer). */}
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>Confirmar a solicitação de troca de motorista?</p>
                <ul className="list-disc pl-5 space-y-1 text-left">
                  <li>
                    Pedido: <strong>{c.order.internalOrderId || c.order.lalamoveId}</strong>
                  </li>
                  <li>
                    Sai: <strong>{c.order.driverName || 'o motorista atual'}</strong>
                  </li>
                  <li>
                    Motivo informado: <strong>{reasonLabel(c.changeDriverReason)}</strong>
                  </li>
                </ul>
                <p>
                  A Lalamove procura outro motorista para este mesmo pedido, com o mesmo endereço e
                  o mesmo valor. O pedido <strong>não é cancelado</strong> e a troca{' '}
                  <strong>não pode ser desfeita</strong> pelo sistema: volte a procurar o motorista
                  anterior no painel de frota.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!c.order.driverLalamoveId || !c.changeDriverReason) return;
                c.changeDriverMutation.mutate({
                  orderId: c.order.lalamoveId,
                  driverLalamoveId: c.order.driverLalamoveId,
                  reason: c.changeDriverReason,
                });
              }}
            >
              Confirmar Troca
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Button size="sm" variant="ghost" onClick={() => c.setShowChangeDriver(false)}>
        Cancelar
      </Button>
    </div>
  );
}