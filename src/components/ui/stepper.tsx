import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface EtapaStepper {
  id: string;
  rotulo: string;
}

interface StepperProps {
  etapas: readonly EtapaStepper[];
  /** Id da etapa em que o usuario esta agora. */
  atual: string;
  rotuloAcessivel?: string;
  className?: string;
}

/**
 * UX-118: trilha de etapas do wizard. E so leitura (nao navega): o passo atual
 * recebe `aria-current="step"` para o leitor de tela anunciar onde o usuario esta,
 * e os anteriores ficam marcados como concluidos.
 */
export function Stepper({ etapas, atual, rotuloAcessivel = 'Etapas', className }: StepperProps) {
  const indiceAtual = etapas.findIndex((etapa) => etapa.id === atual);

  return (
    <ol aria-label={rotuloAcessivel} className={cn('flex flex-wrap items-center gap-2 text-xs', className)}>
      {etapas.map((etapa, i) => {
        const concluida = indiceAtual > -1 && i < indiceAtual;
        const corrente = i === indiceAtual;
        const estado = concluida ? 'concluida' : corrente ? 'atual' : 'pendente';

        return (
          <li
            key={etapa.id}
            aria-current={corrente ? 'step' : undefined}
            data-estado={estado}
            className="flex items-center gap-2"
          >
            <span
              aria-hidden="true"
              className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                concluida && 'border-primary bg-primary text-primary-foreground',
                corrente && 'border-primary text-primary',
                estado === 'pendente' && 'border-border text-muted-foreground',
              )}
            >
              {concluida ? <Check aria-hidden="true" className="h-3 w-3" /> : i + 1}
            </span>
            <span className={corrente ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
              {etapa.rotulo}
            </span>
            {i < etapas.length - 1 && <span aria-hidden="true" className="h-px w-6 bg-border" />}
          </li>
        );
      })}
    </ol>
  );
}
