import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Ban, Star } from 'lucide-react';
import type { OrderActionsController } from './useOrderActionsController';

export function FleetActionsBox({ c }: { c: OrderActionsController }) {
  // Sem `lalamove_id` do motorista nao existe `driver_fid`: favoritar/bloquear
  // mandaria um UUID local para a UAPI, que responde 400 e nao muda nada.
  if (!c.order.driverLalamoveId) return null;
  // F-15: favoritar/bloquear motorista e decisao de frota — `operator` nao tem
  // essa alca na edge; botao visivel que so devolve erro e ruido na tela.
  if (!c.podeGerirFrota) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        className="gap-2"
        disabled={c.fleetMutation.isPending}
        onClick={() => void c.handleFleetAction('add')}
      >
        <Star aria-hidden="true" className="w-4 h-4" />
        Favoritar motorista
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="gap-2"
        disabled={c.fleetMutation.isPending}
        onClick={() => c.setBlockConfirmOpen(true)}
      >
        <Ban aria-hidden="true" className="w-4 h-4" />
        Bloquear motorista
      </Button>

      {/* Etapa 266: bloqueio vale para todos os pedidos futuros da conta, e
          ficava a um clique de distancia do 'Favoritar'. */}
      <AlertDialog open={c.blockConfirmOpen} onOpenChange={c.setBlockConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bloquear este motorista?</AlertDialogTitle>
            <AlertDialogDescription>
              {c.order.driverName || 'O motorista'} deixará de ser oferecido em{' '}
              <strong>todos os pedidos futuros</strong> da conta corporativa, não só neste. Dá para
              desfazer no painel de frota.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                c.setBlockConfirmOpen(false);
                void c.handleFleetAction('block');
              }}
            >
              Bloquear motorista
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}