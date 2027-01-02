import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toLocalInputValue } from './constantes';
import type {
  FormFieldUpdater,
  NewOrderFormState,
  ScheduleValidation,
  ServerFieldError,
} from './tipos';

interface ScheduleSectionProps {
  form: NewOrderFormState;
  setField: FormFieldUpdater;
  scheduleValidation: ScheduleValidation;
  serverFieldError?: ServerFieldError | null;
}

/** Scheduled pickup (Lalamove v3: opcional; janela 30min–30dias). */
export function ScheduleSection({
  form,
  setField,
  scheduleValidation,
  serverFieldError = null,
}: ScheduleSectionProps) {
  const uid = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={`${uid}-schedule`} className="text-xs font-semibold">Agendamento (opcional)</Label>
      <Input
        id={`${uid}-schedule`}
        aria-invalid={serverFieldError?.field === 'schedule'}
        type="datetime-local"
        value={form.scheduleAt}
        onChange={e => setField('scheduleAt', e.target.value)}
        min={toLocalInputValue(new Date(Date.now() + 31 * 60_000))}
        max={toLocalInputValue(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000))}
      />
      {form.scheduleAt && !scheduleValidation.valid && (
        <p className="text-xs text-destructive">{scheduleValidation.error}</p>
      )}
      {form.scheduleAt && scheduleValidation.valid && (
        <p className="text-xs text-muted-foreground">
          Coleta agendada para {new Date(form.scheduleAt).toLocaleString('pt-BR')} — enviado como UTC ISO-8601 à Lalamove.
        </p>
      )}
      {serverFieldError?.field === 'schedule' && (
        <p className="text-xs text-destructive" role="alert">{serverFieldError.message}</p>
      )}
    </div>
  );
}
