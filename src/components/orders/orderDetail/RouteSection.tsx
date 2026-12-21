import { Button } from '@/components/ui/button';
import { MapPin, ExternalLink } from 'lucide-react';
import { OrderTrackingMap } from '@/components/map/OrderTrackingMap';
import type { Order } from './tipos';
import type { TrackingMapData } from './tipos';

export function RouteSection({
  order,
  trackingMapData,
}: {
  order: Order;
  trackingMapData: TrackingMapData | null | undefined;
}) {
  return (
    <>
      {/* Trajeto no mapa (etapa 58) — lazy (etapa 79): sem tracking ativo o
                mini-mapa não é instanciado, evitando map load sem uso. */}
      {trackingMapData?.isTrackingActive ? (
        <div className="glass-card p-4 rounded-lg">
          <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
            <MapPin aria-hidden="true" className="w-4 h-4" />
            Trajeto
          </h3>
          <OrderTrackingMap
            pickup={trackingMapData?.pickup}
            delivery={trackingMapData?.delivery}
            driver={trackingMapData?.driver}
            expectedRoute={trackingMapData?.expectedRoute}
            className="h-56 w-full"
          />
        </div>
      ) : (
        order.shareLink && (
          <div className="glass-card p-4 rounded-lg">
            <h3 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
              <MapPin aria-hidden="true" className="w-4 h-4" />
              Trajeto
            </h3>
            <p className="text-xs text-muted-foreground mb-3">
              O rastreamento deste pedido não está ativo no momento.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => window.open(order.shareLink!, '_blank', 'noopener,noreferrer')}
              aria-label="Abrir rastreio Lalamove em nova aba"
            >
              Abrir rastreio Lalamove
              <ExternalLink className="w-3.5 h-3.5 ml-2" aria-hidden="true" />
              <span className="sr-only">(abre em nova aba)</span>
            </Button>
          </div>
        )
      )}
    </>
  );
}
