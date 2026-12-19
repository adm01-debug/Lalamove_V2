import { Bell } from 'lucide-react';
import { StatusTimeline } from '../StatusTimeline';
import { OrderGeoEvents } from '../OrderGeoEvents';
import type { Order } from './tipos';

export function TrackingSection({ order }: { order: Order }) {
  return (
    <>
      {/* Eventos geográficos: aproximação/chegada do motorista + reenvio
                manual do aviso (etapas 62/63 do plano Google). */}
      <div className="glass-card p-4 rounded-lg">
        <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
          <Bell aria-hidden="true" className="w-4 h-4" />
          Eventos de rastreio
        </h3>
        <OrderGeoEvents orderId={order.id} driverId={order.driverId} />
      </div>

      {/* Timeline de Status (auditável) */}
      <StatusTimeline orderId={order.id} />
    </>
  );
}
