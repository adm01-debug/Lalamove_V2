import { useId } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Package, Weight } from 'lucide-react';
import { handlingInstructionOptions, itemCategoryOptions } from './constantes';
import type { FormFieldUpdater, NewOrderFormState } from './tipos';

interface CargoSectionProps {
  form: NewOrderFormState;
  setField: FormFieldUpdater;
  weightOptions: { value: string; label: string }[];
}

/** Item Information (Lalamove v3) — apenas serviços que aceitam `item`. */
export function CargoSection({ form, setField, weightOptions }: CargoSectionProps) {
  const uid = useId();
  return (
    <div className="space-y-3 p-3 rounded-xl border border-border/50 bg-background/50">
      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
        <Package aria-hidden="true" className="w-3.5 h-3.5 text-muted-foreground" />
        Informações da Carga
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor={`${uid}-quantity`} className="text-xs">Quantidade</Label>
          <Input
            id={`${uid}-quantity`}
            type="number"
            min="1"
            value={form.itemQuantity}
            onChange={e => setField('itemQuantity', e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label id={`${uid}-weight`} className="text-xs flex items-center gap-1"><Weight aria-hidden="true" className="w-3 h-3" /> Peso</Label>
          <Select value={form.itemWeight} onValueChange={v => setField('itemWeight', v)}>
            <SelectTrigger aria-labelledby={`${uid}-weight`}><SelectValue placeholder="Selecione a faixa" /></SelectTrigger>
            <SelectContent>
              {weightOptions.map(w => (
                <SelectItem key={w.value} value={w.value}>{w.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-1" role="group" aria-labelledby={`${uid}-categories`}>
        <Label id={`${uid}-categories`} className="text-xs">Categorias</Label>
        <div className="grid grid-cols-2 gap-1.5">
          {itemCategoryOptions.map(c => (
            <label key={c.value} className="flex items-center gap-2 p-1.5 rounded border border-border/50 hover:bg-secondary/50 cursor-pointer text-xs">
              <Checkbox
                checked={form.itemCategories.includes(c.value)}
                onCheckedChange={() => setField('itemCategories',
                  form.itemCategories.includes(c.value)
                    ? form.itemCategories.filter(v => v !== c.value)
                    : [...form.itemCategories, c.value]
                )}
              />
              {c.label}
            </label>
          ))}
        </div>
      </div>
      <div className="space-y-1" role="group" aria-labelledby={`${uid}-handling`}>
        <Label id={`${uid}-handling`} className="text-xs">Instruções de Manuseio</Label>
        <div className="grid grid-cols-2 gap-1.5">
          {handlingInstructionOptions.map(h => (
            <label key={h.value} className="flex items-center gap-2 p-1.5 rounded border border-border/50 hover:bg-secondary/50 cursor-pointer text-xs">
              <Checkbox
                checked={form.itemHandling.includes(h.value)}
                onCheckedChange={() => setField('itemHandling',
                  form.itemHandling.includes(h.value)
                    ? form.itemHandling.filter(v => v !== h.value)
                    : [...form.itemHandling, h.value]
                )}
              />
              {h.label}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
