import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { useUpdateDriver, type DriverWithIncidents } from '@/hooks/useDrivers';
import type { VehicleType } from '@/types';

/**
 * `useUpdateDriver` existia sem nenhum chamador: as vias vivas (aprovar,
 * bloquear, whitelist, blacklist) so escrevem status e listas, entao
 * `drivers.notes`, telefone, placa e tipo de veiculo nao tinham como ser
 * corrigidos pela interface. Risco (`risk_score`/`risk_level`) fica de fora de
 * proposito: quem calcula e a edge `evaluate-driver`.
 */
const VEHICLE_LABELS: Record<VehicleType, string> = {
  MOTORCYCLE: 'Moto',
  CAR: 'Carro',
  VAN: 'Van',
  TRUCK: 'Caminhão',
};

interface Props {
  driver: DriverWithIncidents | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Quem monta este formulario e a DriversPage com `key={driver.id}`: trocar de
 * motorista remonta o componente e os campos nascem com o cadastro certo, sem
 * efeito de sincronizacao (que o lint `react-hooks/set-state-in-effect` barra).
 */
function FormularioDeEdicao({
  driver,
  onOpenChange,
}: {
  driver: DriverWithIncidents;
  onOpenChange: (open: boolean) => void;
}) {
  const atualizar = useUpdateDriver();
  const [nome, setNome] = useState(driver.name ?? '');
  const [telefone, setTelefone] = useState(driver.phone ?? '');
  const [tipoVeiculo, setTipoVeiculo] = useState<VehicleType | ''>(
    (driver.vehicleType as VehicleType | undefined) ?? '',
  );
  const [placa, setPlaca] = useState(driver.vehiclePlate ?? '');
  const [observacoes, setObservacoes] = useState(driver.notes ?? '');

  const nomeLimpo = nome.trim();
  const podeSalvar = nomeLimpo.length > 0 && !atualizar.isPending;

  const salvar = () => {
    if (!podeSalvar) return;
    atualizar.mutate(
      {
        id: driver.id,
        data: {
          name: nomeLimpo,
          phone: telefone.trim(),
          vehicle_type: tipoVeiculo === '' ? undefined : tipoVeiculo,
          vehicle_plate: placa.trim().toUpperCase(),
          notes: observacoes.trim(),
        },
      },
      { onSuccess: () => onOpenChange(false) },
    );
  };

  return (
    <>
      <DialogHeader>
          <DialogTitle>Editar motorista</DialogTitle>
          <DialogDescription>
            Corrige o cadastro de {driver.name}. Status, whitelist e blacklist continuam nos botões
            próprios.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="motorista-nome">Nome</Label>
            <Input
              id="motorista-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              aria-invalid={nomeLimpo.length === 0}
              aria-describedby={nomeLimpo.length === 0 ? 'motorista-nome-erro' : undefined}
            />
            {nomeLimpo.length === 0 && (
              <p id="motorista-nome-erro" role="alert" className="text-xs text-destructive">O nome não pode ficar em branco.</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="motorista-telefone">Telefone</Label>
              <Input
                id="motorista-telefone"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(11) 90000-0000"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="motorista-placa">Placa</Label>
              <Input
                id="motorista-placa"
                value={placa}
                onChange={(e) => setPlaca(e.target.value)}
                placeholder="ABC1D23"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="motorista-veiculo">Tipo de veículo</Label>
            <Select
              value={tipoVeiculo === '' ? undefined : tipoVeiculo}
              onValueChange={(v) => setTipoVeiculo(v as VehicleType)}
            >
              <SelectTrigger id="motorista-veiculo" aria-label="Tipo de veículo">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(VEHICLE_LABELS) as VehicleType[]).map((tipo) => (
                  <SelectItem key={tipo} value={tipo}>
                    {VEHICLE_LABELS[tipo]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="motorista-observacoes">Observações</Label>
            <Textarea
              id="motorista-observacoes"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              rows={3}
              placeholder="Contexto que a operação precisa saber sobre este motorista"
            />
          </div>
        </div>

      <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={atualizar.isPending}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={!podeSalvar}>
            {atualizar.isPending && <Loader2 aria-hidden="true" className="w-4 h-4 mr-2 animate-spin" />}
            Salvar
          </Button>
      </DialogFooter>
    </>
  );
}

export function DriverEditDialog({ driver, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-background/95 backdrop-blur-xl border-border/50">
        {driver && (
          <FormularioDeEdicao key={driver.id} driver={driver} onOpenChange={onOpenChange} />
        )}
      </DialogContent>
    </Dialog>
  );
}
