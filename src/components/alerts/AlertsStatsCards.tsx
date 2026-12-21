import { motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, Bell, Info } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { SeverityFilter } from '@/hooks/useAlertsUrlState';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

interface AlertsStatsCardsProps {
  total: number;
  critical: number;
  warning: number;
  info: number;
  severityFilter: SeverityFilter;
  onSelect: (severity: string) => void;
}

/** Cartões-resumo por severidade; funcionam também como filtro rápido. */
export function AlertsStatsCards({
  total,
  critical,
  warning,
  info,
  severityFilter,
  onSelect,
}: AlertsStatsCardsProps) {
  const statsCards = [
    {
      key: 'ALL',
      label: 'Total',
      fullLabel: 'Total de alertas',
      value: total,
      icon: Bell,
      color: 'text-foreground',
      bg: 'bg-secondary/50',
      border: 'border-border/50',
    },
    {
      key: 'CRITICAL',
      label: 'Críticos',
      fullLabel: 'Alertas críticos',
      value: critical,
      icon: AlertCircle,
      color: 'text-destructive',
      bg: 'bg-destructive/10',
      border: 'border-destructive/30',
    },
    {
      key: 'WARNING',
      label: 'Avisos',
      fullLabel: 'Avisos',
      value: warning,
      icon: AlertTriangle,
      color: 'text-warning',
      bg: 'bg-warning/10',
      border: 'border-warning/30',
    },
    {
      key: 'INFO',
      label: 'Info',
      fullLabel: 'Informativos',
      value: info,
      icon: Info,
      color: 'text-info',
      bg: 'bg-info/10',
      border: 'border-info/30',
    },
  ];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4"
    >
      {statsCards.map((stat) => (
        <motion.div key={stat.key} variants={itemVariants}>
          <Card
            variant={
              severityFilter === stat.key
                ? stat.key === 'CRITICAL'
                  ? 'gradientDestructive'
                  : stat.key === 'WARNING'
                    ? 'gradientWarning'
                    : stat.key === 'INFO'
                      ? 'gradientSuccess'
                      : 'gradientPrimary'
                : 'glass'
            }
            hover="lift"
            className={cn(
              'cursor-pointer transition-all duration-300 touch-manipulation active:scale-[0.98]',
              severityFilter === stat.key && 'ring-2 ring-offset-2 ring-offset-background',
            )}
            onClick={() => onSelect(stat.key)}
          >
            <CardContent className="p-2 sm:p-4">
              <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-3">
                <div
                  className={cn(
                    'p-1.5 sm:p-2.5 rounded-lg border flex-shrink-0 transition-colors',
                    severityFilter === stat.key ? 'bg-foreground/20 border-white/10' : cn(stat.bg, stat.border),
                  )}
                >
                  <stat.icon
                    className={cn(
                      'w-3.5 h-3.5 sm:w-5 sm:h-5',
                      severityFilter === stat.key ? 'text-white' : stat.color,
                    )}
                  />
                </div>
                <div className="text-center sm:text-left">
                  <p
                    className={cn(
                      'text-lg sm:text-2xl font-bold',
                      severityFilter === stat.key ? 'text-white' : stat.color,
                    )}
                  >
                    {stat.value}
                  </p>
                  <p className="text-xs sm:text-xs text-muted-foreground">
                    <span className="sm:hidden">{stat.label}</span>
                    <span className="hidden sm:inline">{stat.fullLabel}</span>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </motion.div>
  );
}
