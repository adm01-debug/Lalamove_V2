/**
 * Classes literais por tom do tema.
 *
 * `bg-${cor}` montada em tempo de execução não gera CSS no Tailwind (o scanner
 * só enxerga strings completas), então telas que escolhem o tom pelo dado
 * ficavam sem cor. Aqui as classes existem de forma literal.
 */
export type TomDoTema = 'primary' | 'accent' | 'success' | 'warning' | 'destructive' | 'muted';

export interface ClassesDoTom {
  /** Fundo translúcido a 10% — ícone em quadro pequeno. */
  bg10: string;
  /** Fundo translúcido a 20% — ícone em destaque. */
  bg20: string;
  /** Texto na cor do tom. */
  text: string;
  /** Borda translúcida a 30%. */
  border30: string;
  /** Gradiente horizontal para barra de topo do cartão. */
  gradient: string;
}

export const TONE_CLASSES: Record<TomDoTema, ClassesDoTom> = {
  primary: {
    bg10: 'bg-primary/10',
    bg20: 'bg-primary/20',
    text: 'text-primary',
    border30: 'border-primary/30',
    gradient: 'from-primary to-primary/50',
  },
  accent: {
    bg10: 'bg-accent/10',
    bg20: 'bg-accent/20',
    text: 'text-accent',
    border30: 'border-accent/30',
    gradient: 'from-accent to-accent/50',
  },
  success: {
    bg10: 'bg-success/10',
    bg20: 'bg-success/20',
    text: 'text-success',
    border30: 'border-success/30',
    gradient: 'from-success to-success/50',
  },
  warning: {
    bg10: 'bg-warning/10',
    bg20: 'bg-warning/20',
    text: 'text-warning',
    border30: 'border-warning/30',
    gradient: 'from-warning to-warning/50',
  },
  destructive: {
    bg10: 'bg-destructive/10',
    bg20: 'bg-destructive/20',
    text: 'text-destructive',
    border30: 'border-destructive/30',
    gradient: 'from-destructive to-destructive/50',
  },
  muted: {
    bg10: 'bg-muted-foreground/10',
    bg20: 'bg-muted-foreground/20',
    text: 'text-muted-foreground',
    border30: 'border-muted-foreground/30',
    gradient: 'from-muted-foreground to-muted-foreground/50',
  },
};

/** Tom desconhecido cai em `muted`, nunca em classe vazia. */
export const toneClasses = (tom: string): ClassesDoTom => TONE_CLASSES[tom as TomDoTema] ?? TONE_CLASSES.muted;
