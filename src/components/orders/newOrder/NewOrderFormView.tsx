import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { AlertTriangle, ArrowLeft, ArrowRight, DollarSign } from 'lucide-react';
import { CargoSection } from './CargoSection';
import { GuardianSection } from './GuardianSection';
import { RecipientSection } from './RecipientSection';
import { RouteVehicleSection } from './RouteVehicleSection';
import { ScheduleSection } from './ScheduleSection';
import { SenderSection } from './SenderSection';
import { SpecialRequestsSection } from './SpecialRequestsSection';
import { PASSOS_DO_PEDIDO, TOTAL_DE_PASSOS, passoDoCampo } from './passos';
import type { NewOrderController } from './useNewOrderController';

interface NewOrderFormViewProps {
  controller: NewOrderController;
  onCancel: () => void;
}

/**
 * Passo `form` do dialogo em 4 etapas (UX-117). Cada etapa mostra so as secoes
 * que pertencem a ela; o rodape avanca e, na ultima, cota.
 */
export function NewOrderFormView({ controller: c, onCancel }: NewOrderFormViewProps) {
  const uid = useId();
  // A cotacao desmonta esta tela; ao voltar com recusa, abre no passo do campo recusado.
  const [indice, setIndice] = useState(() => passoDoCampo(c.serverFieldError?.field));
  const passo = PASSOS_DO_PEDIDO[indice];
  const motivo = passo.bloqueio(c);
  const ultimo = indice === TOTAL_DE_PASSOS - 1;

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Passo {indice + 1} de {TOTAL_DE_PASSOS}
          </p>
          <h3 className="text-sm font-semibold">{passo.titulo}</h3>
          <p className="text-xs text-muted-foreground">{passo.descricao}</p>
        </div>
        <Progress
          value={((indice + 1) / TOTAL_DE_PASSOS) * 100}
          className="mt-1 h-1.5 w-24 shrink-0"
          aria-label={`Etapa ${indice + 1} de ${TOTAL_DE_PASSOS} do novo pedido`}
        />
      </div>

      {passo.id === 'remetente' && (
        <SenderSection
          form={c.form}
          setField={c.updateField}
          validation={c.senderPhoneValidation}
          pickupContactPhoneValidation={c.pickupContactPhoneValidation}
          serverFieldError={c.serverFieldError}
          pickupGeo={c.pickupGeo}
          setPickupGeo={c.setPickupGeo}
          onApplyContact={c.applyContact}
        />
      )}

      {passo.id === 'destinatario' && (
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
      )}

      {passo.id === 'rota' && (
        <>
          <RouteVehicleSection
            form={c.form}
            setField={c.updateField}
            availableVehicleTypes={c.availableVehicleTypes}
            serverFieldError={c.serverFieldError}
          />
          {c.acceptsItem && (
            <CargoSection form={c.form} setField={c.updateField} weightOptions={c.weightOptions} />
          )}
        </>
      )}

      {passo.id === 'extras' && (
        <>
          <SpecialRequestsSection
            form={c.form}
            activeService={c.activeService}
            availableSpecialRequests={c.availableSpecialRequests}
            onToggle={c.toggleSpecialRequest}
            serverFieldError={c.serverFieldError}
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
            serverFieldError={c.serverFieldError}
          />

          <GuardianSection
            form={c.form}
            setField={c.updateField}
            approachRadiusValidation={c.approachRadiusValidation}
            approachEtaValidation={c.approachEtaValidation}
          />
        </>
      )}

      {c.error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
          <AlertTriangle aria-hidden="true" className="w-4 h-4 shrink-0" />
          {c.error}
        </div>
      )}

      {motivo && (
        <p role="status" className="text-xs text-muted-foreground">
          {motivo}
        </p>
      )}

      <div className="flex justify-between gap-2 pt-2">
        <Button
          variant="ghost"
          onClick={() => (indice === 0 ? onCancel() : setIndice(i => Math.max(0, i - 1)))}
        >
          {indice === 0 ? 'Cancelar' : (<><ArrowLeft aria-hidden="true" className="w-4 h-4 mr-2" />Voltar</>)}
        </Button>

        {ultimo ? (
          <Button
            variant="gradient"
            onClick={c.handleGetQuotation}
            disabled={!c.isValid}
            title={motivo ?? undefined}
          >
            <DollarSign aria-hidden="true" className="w-4 h-4 mr-2" />
            Obter Cotacao
          </Button>
        ) : (
          <Button
            variant="gradient"
            onClick={() => setIndice(i => Math.min(TOTAL_DE_PASSOS - 1, i + 1))}
            disabled={motivo !== null}
            title={motivo ?? undefined}
          >
            Continuar
            <ArrowRight aria-hidden="true" className="w-4 h-4 ml-2" />
          </Button>
        )}
      </div>
    </div>
  );
}
