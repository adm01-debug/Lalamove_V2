import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Pencil } from 'lucide-react';
import type { OrderActionsController } from './useOrderActionsController';

/**
 * Edicao do pedido pela tela (PATCH /v3/orders/{id}).
 *
 * O backend existia desde a etapa 107 ? `edit-order` na lalamove-api e o
 * handler de `ORDER_EDITED` no webhook ?, mas nenhuma tela chamava: o operador
 * so via "Editar: motivo" quando a janela estava fechada.
 */
export function EditOrderBox({ c }: { c: OrderActionsController }) {
  if (!c.editVerdict.allowed) return null;

  if (!c.showEdit) {
    return (
      <Button variant="outline" size="sm" className="gap-2" onClick={c.openEdit}>
        <Pencil className="w-4 h-4" />
        Editar pedido
      </Button>
    );
  }

  const updateStop = (stopIndex: number, field: 'address' | 'contactName' | 'contactPhone' | 'remarks', value: string) => {
    c.setEditedStops((prev) =>
      prev.map((s) => (s.stopIndex === stopIndex ? { ...s, [field]: value } : s)),
    );
  };

  return (
    <div className="space-y-3 rounded-md border border-border/60 bg-muted/30 p-3">
      <div>
        <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
          <Pencil className="w-4 h-4 text-muted-foreground" /> Editar pedido
        </p>
        <p className="text-xs text-muted-foreground">
          A Lalamove aplica a altera??o na hora e avisa o motorista. Endere?o novo exige confirma??o
          por telefone com o destinat?rio ? o app registra o resumo em <code>ORDER_EDITED</code>.
        </p>
      </div>

      {c.editStopsLoading && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando paradas?
        </p>
      )}

      {!c.editStopsLoading && c.editedStops.length === 0 && (
        <p className="text-xs text-destructive" role="alert">
          Este pedido n?o tem paradas registradas ? n?o h? o que editar por aqui.
        </p>
      )}

      {c.editedStops.map((stop) => (
        <div key={stop.stopIndex} className="space-y-2 rounded-md border border-border/40 p-2">
          <p className="text-xs font-semibold text-foreground">
            Parada {stop.stopIndex + 1}
            {stop.stopIndex === 0 ? ' (coleta)' : ' (entrega)'}
          </p>
          <Input
            value={stop.address}
            onChange={(e) => updateStop(stop.stopIndex, 'address', e.target.value)}
            placeholder="Endere?o completo"
            aria-label={`Endere?o da parada ${stop.stopIndex + 1}`}
          />
          <div className="flex gap-2">
            <Input
              value={stop.contactName}
              onChange={(e) => updateStop(stop.stopIndex, 'contactName', e.target.value)}
              placeholder="Nome do contato"
              className="flex-1"
              aria-label={`Contato da parada ${stop.stopIndex + 1}`}
            />
            <Input
              value={stop.contactPhone}
              onChange={(e) => updateStop(stop.stopIndex, 'contactPhone', e.target.value)}
              placeholder="Telefone com DDD"
              inputMode="tel"
              className="w-40"
              aria-label={`Telefone da parada ${stop.stopIndex + 1}`}
            />
          </div>
          <textarea
            value={stop.remarks}
            onChange={(e) => updateStop(stop.stopIndex, 'remarks', e.target.value.slice(0, 200))}
            placeholder="Observa??o para o motorista (opcional, m?x. 200)"
            className="w-full min-h-14 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Observa??o da parada ${stop.stopIndex + 1}`}
          />
        </div>
      ))}

      {c.editedStops.length > 0 && c.editCheck.error && (
        <p className="text-xs text-destructive" role="alert">
          {c.editCheck.error}
        </p>
      )}

      <div className="flex gap-2 justify-end">
        <Button size="sm" variant="ghost" onClick={c.clearEdit}>
          Cancelar
        </Button>
        <Button
          size="sm"
          onClick={() =>
            c.editMutation.mutate({
              orderId: c.order.lalamoveId,
              stops: c.editedStops,
            })
          }
          disabled={c.editMutation.isPending || !c.editCheck.valid}
        >
          {c.editMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirmar edi??o'}
        </Button>
      </div>
    </div>
  );
}
