import { DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import type { Order } from './tipos';
import { iconeDoVeiculo, statusConfig } from './constantes';

export function OrderDetailHeader({ order }: { order: Order }) {
  const status = statusConfig[order.status];

  return (
    <DialogHeader>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{iconeDoVeiculo(order.vehicleType)}</span>
          <div>
            <DialogTitle className="text-xl">
              {order.internalOrderId || order.lalamoveId}
            </DialogTitle>
            <p className="text-sm text-muted-foreground mt-1">Lalamove ID: {order.lalamoveId}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {order.shareLink && (
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 h-8"
                onClick={() => window.open(order.shareLink, '_blank', 'noopener,noreferrer')}
                aria-label="Abrir link de rastreio Lalamove em nova aba"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /> Rastrear
                <span className="sr-only">(abre em nova aba)</span>
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(order.shareLink!);
                    toast.success('Link de rastreio copiado');
                  } catch {
                    toast.error('Não foi possível copiar o link');
                  }
                }}
                aria-label="Copiar link de rastreio"
              >
                <Copy aria-hidden="true" className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
          <Badge variant={status.variant} className="text-sm">
            {status.label}
          </Badge>
        </div>
      </div>
    </DialogHeader>
  );
}
