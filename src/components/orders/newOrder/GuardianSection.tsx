import { useId } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FormFieldUpdater, NewOrderFormState } from './tipos';
import type { ApproachValidation } from './useNewOrderForm';

interface GuardianSectionProps {
  form: NewOrderFormState;
  setField: FormFieldUpdater;
  approachRadiusValidation: ApproachValidation;
  approachEtaValidation: ApproachValidation;
}

/** Guardian System Settings — avisos, POD e override dos padrões globais (Etapa 90). */
export function GuardianSection({
  form,
  setField,
  approachRadiusValidation,
  approachEtaValidation,
}: GuardianSectionProps) {
  const uid = useId();
  return (
    <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-4 animate-fade-up">
      <div className="flex items-center gap-2 text-sm font-bold text-primary">
        <Zap aria-hidden="true" className="w-4 h-4" />
        LALAMOVE GUARDIAN
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-background/50 border border-border/50">
          <div className="space-y-0.5">
            <Label htmlFor={`${uid}-notify-supplier`} className="text-sm font-medium">Notificar Fornecedor</Label>
            <p className="text-xs text-muted-foreground">Aviso automático via WhatsApp (Zapp)</p>
          </div>
          <Checkbox
            id={`${uid}-notify-supplier`}
            checked={form.autoNotifySupplier}
            onCheckedChange={(v) => setField('autoNotifySupplier', !!v)}
          />
        </div>

        {form.autoNotifySupplier && (
          <div className="space-y-1 animate-in slide-in-from-top-1 duration-200">
            <Label htmlFor={`${uid}-supplier-contact`} className="text-xs">Contato Fornecedor (WhatsApp)</Label>
            <Input
              id={`${uid}-supplier-contact`}
              placeholder="+55 11 9..."
              value={form.supplierContact}
              onChange={e => setField('supplierContact', e.target.value)}
              className="h-8 text-xs"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-background/50 border border-border/50">
          <div className="space-y-0.5">
            <Label htmlFor={`${uid}-requires-pod`} className="text-sm font-medium">Foto Obrigatória (POD)</Label>
            <p className="text-xs text-muted-foreground">Alerta crítico se não houver foto</p>
          </div>
          <Checkbox
            id={`${uid}-requires-pod`}
            checked={form.requiresPod}
            onCheckedChange={(v) => setField('requiresPod', !!v)}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor={`${uid}-stalled`} className="text-xs">Alerta Motorista Parado (minutos)</Label>
          <Select
            value={form.stalledThreshold.toString()}
            onValueChange={(v) => setField('stalledThreshold', parseInt(v))}
          >
            <SelectTrigger id={`${uid}-stalled`} aria-label="Alerta de motorista parado (minutos)" className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="5">5 minutos (Rígido)</SelectItem>
              <SelectItem value="10">10 minutos (Padrão)</SelectItem>
              <SelectItem value="15">15 minutos (Flexível)</SelectItem>
              <SelectItem value="30">30 minutos (Longo)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Etapa 90: override dos padrões globais de aviso por pedido. */}
      <div className="pt-2 border-t border-border/50 space-y-3">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Avisos de aproximação</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor={`${uid}-approach-radius`} className="text-xs">Raio de aproximação (m)</Label>
            <Input
              id={`${uid}-approach-radius`}
              type="number"
              min={0}
              placeholder="Padrão do sistema"
              value={form.approachRadius}
              onChange={e => setField('approachRadius', e.target.value)}
              aria-invalid={!approachRadiusValidation.valid}
              className={cn('h-8 text-xs', !approachRadiusValidation.valid && 'border-destructive')}
            />
            {!approachRadiusValidation.valid && (
              <p className="text-xs text-destructive" role="alert">{approachRadiusValidation.error}</p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${uid}-approach-eta`} className="text-xs">ETA de aproximação (min)</Label>
            <Input
              id={`${uid}-approach-eta`}
              type="number"
              min={0}
              placeholder="Padrão do sistema"
              value={form.approachEta}
              onChange={e => setField('approachEta', e.target.value)}
              aria-invalid={!approachEtaValidation.valid}
              className={cn('h-8 text-xs', !approachEtaValidation.valid && 'border-destructive')}
            />
            {!approachEtaValidation.valid && (
              <p className="text-xs text-destructive" role="alert">{approachEtaValidation.error}</p>
            )}
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${uid}-notify-delivery`} className="text-xs">Avisar contato de entrega</Label>
          <Select
            value={form.notifyDeliveryContact}
            onValueChange={(v) => setField('notifyDeliveryContact', v)}
          >
            <SelectTrigger id={`${uid}-notify-delivery`} aria-label="Avisar contato de entrega" className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="inherit">Usar o padrão do sistema</SelectItem>
              <SelectItem value="yes">Sim, avisar neste pedido</SelectItem>
              <SelectItem value="no">Não avisar neste pedido</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="text-xs text-muted-foreground">
          Em branco, o pedido herda o padrão global configurado em Provedores de mapa.
        </p>
      </div>
    </div>
  );
}
