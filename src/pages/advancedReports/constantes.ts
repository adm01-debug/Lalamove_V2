import { formatCurrency } from '@/lib/format';

export const VEHICLE_LABELS: Record<string, string> = {
  MOTORCYCLE: 'Moto', CAR: 'Carro', VAN: 'Van', TRUCK: 'Caminhão', SEDAN: 'Sedan',
};
export const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendente', MATCHED: 'Atribuído', ON_GOING: 'Em andamento',
  PICKED_UP: 'Coletado', COMPLETED: 'Concluído', CANCELLED: 'Cancelado',
  REJECTED: 'Rejeitado', EXPIRED: 'Expirado',
};
export const CHART_COLORS = [
  'hsl(var(--primary))', 'hsl(var(--info))', 'hsl(var(--success))',
  'hsl(var(--warning))', 'hsl(var(--destructive))', 'hsl(var(--accent))',
];

export const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
};
export const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 110, damping: 16 } },
};

/** Ponto único de moeda: `formatCurrency` de `@/lib/format`. */
export const fmtCurrency = (v: number, currency = 'BRL') => formatCurrency(v || 0, currency);
