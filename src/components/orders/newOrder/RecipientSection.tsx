import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MapPin, Phone, User } from 'lucide-react';
import type { GeoAddress } from '@/hooks/useGeoSearch';
import type { Contact } from '@/hooks/useContacts';
import { maskBrazilianPhone } from '@/lib/masks';
import { AddressAutocomplete } from '../AddressAutocomplete';
import { CepQuickFill } from '../CepQuickFill';
import { ContactPicker } from '../ContactPicker';
import { ConfirmacaoNoMapa } from './ConfirmacaoNoMapa';
import type { FormFieldUpdater, NewOrderFormState, ServerFieldError } from './tipos';
import type { PhoneValidation } from './useNewOrderForm';

interface RecipientSectionProps {
  form: NewOrderFormState;
  setField: FormFieldUpdater;
  validation: PhoneValidation;
  serverFieldError: ServerFieldError | null;
  pickupGeo: GeoAddress | null;
  deliveryGeo: GeoAddress | null;
  setDeliveryGeo: (value: GeoAddress | null) => void;
  onApplyContact: (which: 'sender' | 'recipient', contact: Contact) => void;
}

export function RecipientSection({
  form,
  setField,
  validation,
  serverFieldError,
  pickupGeo,
  deliveryGeo,
  setDeliveryGeo,
  onApplyContact,
}: RecipientSectionProps) {
  const uid = useId();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <User aria-hidden="true" className="w-3.5 h-3.5 text-success" />
          Destinatário (Entrega)
        </p>
        <ContactPicker
          kind="recipient"
          label="Buscar destinatário"
          onSelect={contact => onApplyContact('recipient', contact)}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor={`${uid}-name`} className="text-xs">Nome *</Label>
          <Input
            id={`${uid}-name`}
            placeholder="Nome do destinatário"
            value={form.recipientName}
            onChange={e => setField('recipientName', e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${uid}-phone`} className="text-xs flex items-center gap-1"><Phone aria-hidden="true" className="w-3 h-3" /> Telefone *</Label>
          <Input
            id={`${uid}-phone`}
            placeholder="(11) 99999-9999"
            inputMode="tel"
            maxLength={16}
            value={form.recipientPhone}
            onChange={e => setField('recipientPhone', maskBrazilianPhone(e.target.value))}
            aria-invalid={
              (form.recipientPhone.length > 0 && !validation.valid) ||
              serverFieldError?.field === 'recipientPhone'
            }
          />
          {form.recipientPhone.length > 0 && !validation.valid && (
            <p className="text-xs text-destructive">{validation.error}</p>
          )}
          {serverFieldError?.field === 'recipientPhone' && (
            <p className="text-xs text-destructive" role="alert">
              Servidor rejeitou este número: {serverFieldError.message}
            </p>
          )}
        </div>
      </div>
      <div className="space-y-1" role="group" aria-labelledby={`${uid}-address`}>
        <Label id={`${uid}-address`} className="text-xs flex items-center gap-1"><MapPin aria-hidden="true" className="w-3 h-3 text-success" /> Endereço de Entrega *</Label>
        <CepQuickFill
          accent="success"
          label="CEP da entrega"
          onResolved={(formatted) => {
            setField('deliveryAddress', formatted);
            setDeliveryGeo(null);
          }}
        />
        <AddressAutocomplete
          value={form.deliveryAddress}
          onChange={val => {
            setField('deliveryAddress', val);
            if (deliveryGeo && val !== deliveryGeo.formatted) setDeliveryGeo(null);
          }}
          onAddressSelected={setDeliveryGeo}
          // Etapa 81: entrega costuma ser na mesma regiao da coleta —
          // a coordenada ja escolhida e o vies mais fiel que o historico
          // do remetente (o destinatario pode ser de outra cidade).
          customerPhone={pickupGeo ? form.senderPhone || null : null}
          placeholder="Endereço de entrega"
        />
        {serverFieldError?.field === 'address' && (
          <p className="text-xs text-destructive" role="alert">{serverFieldError.message}</p>
        )}
        <ConfirmacaoNoMapa geo={deliveryGeo} lado="entrega" />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${uid}-remarks`} className="text-xs">Observações para o motorista</Label>
        <Input
          id={`${uid}-remarks`}
          placeholder="Ex: Entregar na portaria, bloco B"
          value={form.remarks}
          onChange={e => setField('remarks', e.target.value)}
        />
      </div>
    </div>
  );
}
