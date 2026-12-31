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

interface SenderSectionProps {
  form: NewOrderFormState;
  setField: FormFieldUpdater;
  validation: PhoneValidation;
  /** Etapa 36: opcional; `null` = operador não informou (herda no servidor). */
  pickupContactPhoneValidation?: PhoneValidation | null;
  serverFieldError: ServerFieldError | null;
  pickupGeo: GeoAddress | null;
  setPickupGeo: (value: GeoAddress | null) => void;
  onApplyContact: (which: 'sender' | 'recipient', contact: Contact) => void;
}

export function SenderSection({
  form,
  setField,
  validation,
  pickupContactPhoneValidation = null,
  serverFieldError,
  pickupGeo,
  setPickupGeo,
  onApplyContact,
}: SenderSectionProps) {
  const uid = useId();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <User aria-hidden="true" className="w-3.5 h-3.5 text-info" />
          Remetente (Coleta)
        </p>
        <ContactPicker
          kind="sender"
          label="Buscar remetente"
          onSelect={contact => onApplyContact('sender', contact)}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor={`${uid}-name`} className="text-xs">Nome *</Label>
          <Input
            id={`${uid}-name`}
            placeholder="Nome do remetente"
            value={form.senderName}
            onChange={e => setField('senderName', e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${uid}-phone`} className="text-xs flex items-center gap-1"><Phone aria-hidden="true" className="w-3 h-3" /> Telefone *</Label>
          <Input
            id={`${uid}-phone`}
            placeholder="(11) 99999-9999"
            inputMode="tel"
            maxLength={16}
            value={form.senderPhone}
            onChange={e => setField('senderPhone', maskBrazilianPhone(e.target.value))}
            aria-invalid={
              (form.senderPhone.length > 0 && !validation.valid) ||
              serverFieldError?.field === 'senderPhone'
            }
          />
          {form.senderPhone.length > 0 && !validation.valid && (
            <p className="text-xs text-destructive">{validation.error}</p>
          )}
          {serverFieldError?.field === 'senderPhone' && (
            <p className="text-xs text-destructive" role="alert">
              Servidor rejeitou este número: {serverFieldError.message}
            </p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor={`${uid}-contact-name`} className="text-xs">Responsável pela coleta</Label>
          <Input
            id={`${uid}-contact-name`}
            placeholder="Quem entrega o material"
            value={form.pickupContactName}
            onChange={e => setField('pickupContactName', e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${uid}-contact-phone`} className="text-xs flex items-center gap-1"><Phone aria-hidden="true" className="w-3 h-3" /> Whats dele</Label>
          <Input
            id={`${uid}-contact-phone`}
            placeholder="(11) 99999-9999"
            inputMode="tel"
            maxLength={16}
            value={form.pickupContactPhone}
            onChange={e => setField('pickupContactPhone', maskBrazilianPhone(e.target.value))}
            aria-invalid={Boolean(pickupContactPhoneValidation && !pickupContactPhoneValidation.valid)}
            aria-describedby={`${uid}-contact-phone-hint`}
          />
          <p id={`${uid}-contact-phone-hint`} className="text-xs text-muted-foreground">
            {pickupContactPhoneValidation && !pickupContactPhoneValidation.valid
              ? pickupContactPhoneValidation.error
              : 'Opcional — recebe “motorista a caminho” e “chegou”. Vazio usa o contato do fornecedor.'}
          </p>
        </div>
      </div>
      <div className="space-y-1" role="group" aria-labelledby={`${uid}-address`}>
        <Label id={`${uid}-address`} className="text-xs flex items-center gap-1"><MapPin aria-hidden="true" className="w-3 h-3 text-info" /> Endereço de Coleta *</Label>
        <CepQuickFill
          accent="info"
          label="CEP da coleta"
          onResolved={(formatted) => {
            setField('pickupAddress', formatted);
            setPickupGeo(null);
          }}
        />
        <AddressAutocomplete
          value={form.pickupAddress}
          onChange={val => {
            setField('pickupAddress', val);
            // Texto editado à mão invalida a coordenada que veio do provedor:
            // manter o ponto antigo faria a cotação usar outro endereço.
            if (pickupGeo && val !== pickupGeo.formatted) setPickupGeo(null);
          }}
          onAddressSelected={setPickupGeo}
          customerPhone={form.senderPhone || null}
          placeholder="Endereço de coleta"
        />
        {serverFieldError?.field === 'address' && (
          <p className="text-xs text-destructive" role="alert">{serverFieldError.message}</p>
        )}
        <ConfirmacaoNoMapa geo={pickupGeo} lado="coleta" />
      </div>
    </div>
  );
}
