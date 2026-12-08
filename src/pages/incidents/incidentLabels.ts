import { AlertTriangle, Clock, AlertCircle, XCircle, FileWarning } from 'lucide-react';

export const typeLabels: Record<string, string> = {
  ROUTE_DEVIATION: 'Desvio de Rota',
  LONG_STOP: 'Parada Longa',
  LATE_DELIVERY: 'Atraso na Entrega',
  CUSTOMER_COMPLAINT: 'Reclamação',
  DAMAGE: 'Dano',
  OTHER: 'Outro',
};
export const typeIcons: Record<string, typeof AlertTriangle> = {
  ROUTE_DEVIATION: AlertTriangle,
  LONG_STOP: Clock,
  LATE_DELIVERY: AlertCircle,
  CUSTOMER_COMPLAINT: FileWarning,
  DAMAGE: XCircle,
  OTHER: AlertTriangle,
};
export const severityConfig: Record<
  string,
  {
    label: string;
    variant: 'secondary' | 'warning' | 'destructive';
    color: string;
    bg: string;
    border: string;
  }
> = {
  LOW: {
    label: 'Baixa',
    variant: 'secondary',
    color: 'text-muted-foreground',
    bg: 'bg-secondary/50',
    border: 'border-border/50',
  },
  MEDIUM: {
    label: 'Média',
    variant: 'warning',
    color: 'text-warning',
    bg: 'bg-warning/10',
    border: 'border-warning/30',
  },
  HIGH: {
    label: 'Alta',
    variant: 'destructive',
    color: 'text-destructive',
    bg: 'bg-destructive/10',
    border: 'border-destructive/30',
  },
  CRITICAL: {
    label: 'Crítica',
    variant: 'destructive',
    color: 'text-destructive',
    bg: 'bg-destructive/20',
    border: 'border-destructive/50',
  },
};
