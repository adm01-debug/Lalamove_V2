import { MapPin, Phone, User } from 'lucide-react';
import type { Order } from './tipos';
import { TELEFONE_RESTRITO } from '@/lib/telefoneRestrito';

export function OrderSummarySection({ order }: { order: Order }) {
  // A visao entrega a mascara no lugar do numero para quem nao pode ver contato.
  const telefoneVisivel = !!order.customerPhone && order.customerPhone !== TELEFONE_RESTRITO;
  return (
    <>
      {/* Customer Info */}
      <div className="glass-card p-4 rounded-lg">
        <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
          <User aria-hidden="true" className="w-4 h-4" />
          Cliente
        </h3>
        <p className="font-medium text-foreground">{order.customerName}</p>
        {telefoneVisivel && (
          <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
            <Phone aria-hidden="true" className="w-4 h-4" />
            {order.customerPhone}
          </div>
        )}
      </div>

      {/* Addresses */}
      <div className="glass-card p-4 rounded-lg">
        <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
          <MapPin aria-hidden="true" className="w-4 h-4" />
          Endereços
        </h3>
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
              <span className="text-sm text-primary font-bold">A</span>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Coleta</p>
              <p className="text-sm text-foreground">{order.pickupAddress}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-success/20 flex items-center justify-center flex-shrink-0">
              <span className="text-sm text-success font-bold">B</span>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Entrega</p>
              <p className="text-sm text-foreground">{order.deliveryAddress}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
