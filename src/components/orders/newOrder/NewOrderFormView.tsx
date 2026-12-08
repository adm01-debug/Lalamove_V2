import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertTriangle, DollarSign } from 'lucide-react';
import { CargoSection } from './CargoSection';
import { GuardianSection } from './GuardianSection';
import { RecipientSection } from './RecipientSection';
import { RouteVehicleSection } from './RouteVehicleSection';
import { ScheduleSection } from './ScheduleSection';
import { SenderSection } from './SenderSection';
import { SpecialRequestsSection } from './SpecialRequestsSection';
import type { NewOrderController } from './useNewOrderController';

interface NewOrderFormViewProps {
  controller: NewOrderController;
  onCancel: () => void;
}

/** Passo `form` do diálogo: todas as seções + erro + ações. */
export function NewOrderFormView({ controller: c, onCancel }: NewOrderFormViewProps) {
  const uid = useId();
  return (
    <div className="space-y-4 pt-2">
      <SenderSection
        form={c.form}
        setField={c.updateField}
        validation={c.senderPhoneValidation}
        serverFieldError={c.serverFieldError}
        pickupGeo={c.pickupGeo}
        setPickupGeo={c.setPickupGeo}
        onApplyContact={c.applyContact}
      />

      <RecipientSection
        form={c.form}
        setField={c.updateField}
        validation={c.recipientPhoneValidation}
        serverFieldError={c.serverFieldError}
        pickupGeo={c.pickupGeo}
        deliveryGeo={c.deliveryGeo}
        setDeliveryGeo={c.setDeliveryGeo}
        onApplyContact={c.applyContact}
      />

      <RouteVehicleSection
        form={c.form}
        setField={c.updateField}
        availableVehicleTypes={c.availableVehicleTypes}
      />

      {c.acceptsItem && (
        <CargoSection form={c.form} setField={c.updateField} weightOptions={c.weightOptions} />
      )}

      <SpecialRequestsSection
        form={c.form}
        activeService={c.activeService}
        availableSpecialRequests={c.availableSpecialRequests}
        onToggle={c.toggleSpecialRequest}
      />

      <div className="space-y-2">
        <Label htmlFor={`${uid}-internal-order`} className="text-xs">ID Interno (opcional)</Label>
        <Input
          id={`${uid}-internal-order`}
          placeholder="Ex: PED-12345"
          value={c.form.internalOrderId}
          onChange={e => c.updateField('internalOrderId', e.target.value)}
        />
      </div>

      <ScheduleSection
        form={c.form}
        setField={c.updateField}
        scheduleValidation={c.scheduleValidation}
      />

      <GuardianSection
        form={c.form}
        setField={c.updateField}
        approachRadiusValidation={c.approachRadiusValidation}
        approachEtaValidation={c.approachEtaValidation}
      />

      {c.error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {c.error}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button variant="gradient" onClick={c.handleGetQuotation} disabled={!c.isValid}>
          <DollarSign className="w-4 h-4 mr-2" />
          Obter Cotação
        </Button>
      </div>
    </div>
  );
}
