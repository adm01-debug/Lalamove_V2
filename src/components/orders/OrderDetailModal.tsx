import { forwardRef } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import type { OrderDetailModalProps } from './orderDetail/tipos';
import { useOrderDetailData } from './orderDetail/useOrderDetailData';
import { OrderDetailHeader } from './orderDetail/OrderDetailHeader';
import { OrderSummarySection } from './orderDetail/OrderSummarySection';
import { RouteSection } from './orderDetail/RouteSection';
import { DriverSection } from './orderDetail/DriverSection';
import { GuardianIntelligenceSection } from './orderDetail/GuardianIntelligenceSection';
import { OrderAiAnalysisBox } from './orderDetail/OrderAiAnalysisBox';
import { OrderFactsCard } from './orderDetail/OrderFactsCard';
import { DeliveryCodesSection } from './orderDetail/DeliveryCodesSection';
import { DeliveryProofsSection } from './orderDetail/DeliveryProofsSection';
import { TrackingSection } from './orderDetail/TrackingSection';
import { CommunicationSection } from './orderDetail/CommunicationSection';
import { OrderActions } from './orderDetail/OrderActions';

// forwardRef aqui evita warnings quando este modal está dentro de animações/layout
export const OrderDetailModal = forwardRef<HTMLDivElement, OrderDetailModalProps>(
  function OrderDetailModal({ order, open, onOpenChange }, ref) {
    const { stopsData, stopsError, refetchStops, stopsFetching, proofsData, trackingMapData } =
      useOrderDetailData(order, open);

    // Etapa 187: saiu o `if (!order) return null`. Ao voltar do navegador o id sai
    // da URL e a pagina solta o pedido; desmontar aqui cortava a animacao de saida
    // e o overlay ficava preso na tela. O Radix mantem o conteudo montado enquanto
    // `open` e `false` anima e some sozinho — nao precisa do pedido preenchido.
    if (!order && !open) return null;

    const hasDriver = Boolean(order?.driverId && order?.driverName);

    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent ref={ref} className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {order && (
            <>
              <OrderDetailHeader order={order} />

              <div className="space-y-6 mt-4">
                <OrderSummarySection order={order} />
                <RouteSection order={order} trackingMapData={trackingMapData} />
                {hasDriver && <DriverSection order={order} hasDriver={hasDriver} />}
                <GuardianIntelligenceSection order={order} />
                <OrderAiAnalysisBox order={order} />
                <OrderFactsCard order={order} />
                <DeliveryCodesSection
                  stopsData={stopsData}
                  proofsData={proofsData}
                  stopsError={stopsError}
                  stopsFetching={stopsFetching}
                  refetchStops={refetchStops}
                />
                <DeliveryProofsSection stopsData={stopsData} proofsData={proofsData} />
                <TrackingSection order={order} />
                <CommunicationSection order={order} />
                <OrderActions order={order} onOpenChange={onOpenChange} />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    );
  },
);
