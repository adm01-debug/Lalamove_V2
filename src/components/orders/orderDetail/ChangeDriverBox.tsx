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
        <User className="w-4 h-4" />
        Trocar Motorista
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <User className="w-4 h-4 text-muted-foreground shrink-0" />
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
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              'Confirmar Troca'
            )}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Trocar motorista</AlertDialogTitle>
            <AlertDialogDescription>
              Confirmar solicitação de troca de motorista?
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