import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SERVICE_CATALOG } from '@/lib/lalamoveCatalog';
import type { LalamoveServiceType } from '@/types/lalamove';
import type { NewOrderFormState } from './tipos';

interface SpecialRequestsSectionProps {
  form: NewOrderFormState;
  activeService: LalamoveServiceType;
  availableSpecialRequests: { value: string; label: string; restriction: string | null }[];
  onToggle: (value: string) => void;
}

/** Special Requests — filtrados por tipo de veículo. */
export function SpecialRequestsSection({
  form,
  activeService,
  availableSpecialRequests,
  onToggle,
}: SpecialRequestsSectionProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold">Solicitações Especiais</Label>
        <span className="text-[10px] text-muted-foreground">
          {availableSpecialRequests.length} disponíveis para {SERVICE_CATALOG[activeService].label}
        </span>
      </div>
      {availableSpecialRequests.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          Nenhuma solicitação especial disponível para este veículo.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {availableSpecialRequests.map(sr => (
            <label
              key={sr.value}
              className="flex items-center gap-2 p-2 rounded-lg border border-border/50 hover:bg-secondary/50 cursor-pointer text-sm"
            >
              <Checkbox
                checked={form.specialRequests.includes(sr.value)}
                onCheckedChange={() => onToggle(sr.value)}
              />
              <span className="flex flex-col">
                {sr.label}
                {sr.restriction && (
                  <span className="text-[10px] text-muted-foreground">{sr.restriction}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
