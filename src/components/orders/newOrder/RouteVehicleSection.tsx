import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MapPin, Truck } from 'lucide-react';
import { CITY_LABELS } from '@/lib/lalamoveCatalog';
import { SERVICE_TYPES } from '@/types/lalamove';
import { cityOptions } from './constantes';
import type { FormFieldUpdater, NewOrderFormState, ServerFieldError } from './tipos';

interface RouteVehicleSectionProps {
  form: NewOrderFormState;
  setField: FormFieldUpdater;
  availableVehicleTypes: { value: string; label: string; description: string }[];
  serverFieldError?: ServerFieldError | null;
}

export function RouteVehicleSection({
  form,
  setField,
  availableVehicleTypes,
  serverFieldError = null,
}: RouteVehicleSectionProps) {
  const uid = useId();
  return (
    <>
      {/* Praça da coleta — define os veículos disponíveis */}
      <div className="space-y-2">
        <Label id={`${uid}-city`} className="flex items-center gap-1.5 text-xs font-semibold">
          <MapPin aria-hidden="true" className="w-3.5 h-3.5 text-muted-foreground" />
          Cidade da coleta
        </Label>
        <Select value={form.city} onValueChange={v => setField('city', v)}>
          <SelectTrigger aria-labelledby={`${uid}-city`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {cityOptions.map(c => (
              <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {availableVehicleTypes.length} de {SERVICE_TYPES.length} veículos atendem{' '}
          {CITY_LABELS[form.city]}
        </p>
      </div>

      {/* Veículo */}
      <div className="space-y-2">
        <Label id={`${uid}-vehicle`} className="flex items-center gap-1.5 text-xs font-semibold">
          <Truck aria-hidden="true" className="w-3.5 h-3.5 text-muted-foreground" />
          Tipo de Veículo
        </Label>
        <Select value={form.vehicleType} onValueChange={v => setField('vehicleType', v)}>
          <SelectTrigger
            aria-labelledby={`${uid}-vehicle`}
            aria-invalid={serverFieldError?.field === 'vehicle'}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {availableVehicleTypes.map(vt => (
              <SelectItem key={vt.value} value={vt.value}>
                <span className="flex items-center gap-2">
                  {vt.label}
                  <span className="text-xs text-muted-foreground">— {vt.description}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {serverFieldError?.field === 'vehicle' && (
          <p className="text-xs text-destructive" role="alert">{serverFieldError.message}</p>
        )}
      </div>
    </>
  );
}
