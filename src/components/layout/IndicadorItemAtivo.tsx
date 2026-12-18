import { cn } from '@/lib/utils';

type Props = {
  /** lateral: barra 2px a esquerda (menu lateral); topo: barra 2px no topo (barra inferior e grade "Mais"). */
  orientacao: 'lateral' | 'topo';
};

/** Item 635 (UX-084): um unico sinal visual de "voce esta aqui" em toda a navegacao. */
export function IndicadorItemAtivo({ orientacao }: Props) {
  return (
    <span
      aria-hidden="true"
      data-indicador-ativo={orientacao}
      className={cn(
        'absolute bg-primary pointer-events-none',
        orientacao === 'lateral'
          ? 'left-0 top-1/2 -translate-y-1/2 w-[var(--nav-indicator-w,2px)] h-[calc(var(--nav-item-h,40px)/2)] rounded-full'
          : 'top-0 left-1/2 -translate-x-1/2 h-[var(--nav-indicator-w,2px)] w-[calc(var(--nav-item-h,40px)*0.8)] rounded-b-full',
      )}
    />
  );
}

/** Fundo e texto do item ativo, iguais no desktop, na gaveta, na barra inferior e no "Mais". */
export const CLASSES_ITEM_ATIVO = 'bg-primary/10 text-primary';
