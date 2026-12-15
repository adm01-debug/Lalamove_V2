import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Users, CheckCircle2, Clock, Ban } from 'lucide-react';
import { participacao, type DriverStats } from './driverStats';

interface DriverStatsCardsProps {
  stats: DriverStats;
}

// Item 732: aqui havia trend: 5.2 / 12.5 / -8.3 / -15.2 fixos no codigo. Nao
// existe historico de status por data no banco, entao variacao percentual por
// status seria invencao. O rodape de cada card mostra apenas dado calculado.
const statItems = [
  { icon: Users, label: 'Total', variant: 'primary' as const, key: 'total' as const },
  { icon: CheckCircle2, label: 'Aprovados', variant: 'success' as const, key: 'approved' as const },
  { icon: Clock, label: 'Pendentes', variant: 'warning' as const, key: 'pending' as const },
  { icon: Ban, label: 'Bloqueados', variant: 'destructive' as const, key: 'blocked' as const },
];

function rodape(stat: (typeof statItems)[number], stats: DriverStats): string | null {
  if (stat.key === 'total') {
    if (stats.total === 0) return null;
    return stats.recent30d === 0 ? 'nenhum novo em 30 dias' : `+${stats.recent30d} em 30 dias`;
  }
  const pct = participacao(stats[stat.key], stats.total);
  return pct === null ? null : `${pct}% do total`;
}

export function DriverStatsCards({ stats }: DriverStatsCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
      {statItems.map((stat, index) => (
        <Card key={stat.label} variant="glass" hover="lift" className="animate-fade-up overflow-hidden" style={{ animationDelay: `${index * 75}ms` }}>
          <div className={cn("absolute inset-0 opacity-20",
            stat.variant === 'primary' && "bg-gradient-to-br from-primary/30 to-accent/10",
            stat.variant === 'success' && "bg-gradient-to-br from-success/30 to-emerald/10",
            stat.variant === 'warning' && "bg-gradient-to-br from-warning/30 to-amber/10",
            stat.variant === 'destructive' && "bg-gradient-to-br from-destructive/30 to-rose/10"
          )} />
          <CardContent className="p-3 sm:p-4 relative">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className={cn("p-2 sm:p-2.5 rounded-lg sm:rounded-xl shadow-lg",
                stat.variant === 'primary' && "bg-gradient-to-br from-primary/30 to-accent/20",
                stat.variant === 'success' && "bg-gradient-to-br from-success/30 to-emerald/20",
                stat.variant === 'warning' && "bg-gradient-to-br from-warning/30 to-amber/20",
                stat.variant === 'destructive' && "bg-gradient-to-br from-destructive/30 to-rose/20"
              )}>
                <stat.icon className={cn("w-4 h-4 sm:w-5 sm:h-5",
                  stat.variant === 'primary' && "text-primary",
                  stat.variant === 'success' && "text-success",
                  stat.variant === 'warning' && "text-warning",
                  stat.variant === 'destructive' && "text-destructive"
                )} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xl sm:text-3xl font-bold text-foreground">{stats[stat.key]}</p>
                <div className="flex items-center gap-2 justify-between">
                  <p title={stat.label} className="text-xs sm:text-xs text-muted-foreground font-medium truncate">{stat.label}</p>
                  {rodape(stat, stats) && (
                    <span className="text-[10px] font-medium text-muted-foreground whitespace-nowrap">{rodape(stat, stats)}</span>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
