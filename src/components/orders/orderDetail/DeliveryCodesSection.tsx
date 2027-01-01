import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { KeyRound, Copy, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { Stop, StopProof } from './tipos';

interface DeliveryCodesData {
  stopsData: Stop[] | undefined;
  proofsData: StopProof[] | undefined;
  stopsError: boolean;
  stopsFetching: boolean;
  refetchStops: () => unknown;
}

export function DeliveryCodesSection({
  stopsData,
  proofsData,
  stopsError,
  stopsFetching,
  refetchStops,
}: DeliveryCodesData) {
  return (
    <>
      {/* Delivery Codes (Lalamove v3) */}
      {/* Paradas e POD/POP saem da mesma consulta: sem este aviso as duas secoes
                sumiriam em silencio e o operador leria como "pedido sem prova". */}
      {stopsError && (
        <div className="glass-card p-4 rounded-lg border-destructive/30" role="alert">
          <p className="text-sm text-destructive">
            Não foi possível carregar as paradas deste pedido. Os códigos de entrega e as provas
            (POD/POP) abaixo podem estar ausentes por falha de leitura, não por falta de registro.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2 gap-2"
            onClick={() => void refetchStops()}
            disabled={stopsFetching}
          >
            <RefreshCw aria-hidden="true" className={stopsFetching ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
            Tentar novamente
          </Button>
        </div>
      )}
      {(() => {
        const stops = (stopsData ?? []) as Stop[];
        const codes = stops
          .map((s) => {
            const proof =
              s.lalamove_stop_proofs?.[0] ?? proofsData?.find((p) => p.stop_id === s.id);
            return proof?.delivery_code
              ? {
                  stopId: s.id,
                  stopIndex: s.stop_index,
                  address: s.address,
                  code: proof.delivery_code,
                  status: proof.delivery_code_status,
                }
              : null;
          })
          .filter((v): v is NonNullable<typeof v> => v !== null);

        if (codes.length === 0) return null;

        return (
          <div className="glass-card p-4 rounded-lg border-primary/20 bg-primary/5">
            <h3 className="text-sm font-medium text-primary mb-3 flex items-center gap-2">
              <KeyRound aria-hidden="true" className="w-4 h-4" />
              Códigos de Entrega
            </h3>
            <div className="space-y-2">
              {codes.map((c) => (
                <div
                  key={c.stopId}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-background/60 border border-border/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" size="sm">
                        Parada {c.stopIndex}
                      </Badge>
                      {c.status && (
                        <Badge
                          variant={c.status.toUpperCase() === 'VERIFIED' ? 'success' : 'muted'}
                          size="sm"
                        >
                          {c.status}
                        </Badge>
                      )}
                    </div>
                    {c.address && (
                      <p title={c.address} className="text-xs text-muted-foreground mt-1 truncate">
                        {c.address}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="px-3 py-1.5 rounded-md bg-primary/10 text-primary font-mono text-base font-bold tracking-widest">
                      {c.code}
                    </code>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Copiar código de entrega"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(c.code);
                          toast.success('Código copiado');
                        } catch {
                          toast.error('Não foi possível copiar');
                        }
                      }}
                    >
                      <Copy aria-hidden="true" className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </>
  );
}
