import { Bell, CheckCircle2, XCircle, Clock, Send, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useNotificationStats } from '@/hooks/useNotificationHistory';

export function StatsCards() {
  const {
    data: stats,
    isLoading,
    error: statsError,
    refetch: refetchStats,
  } = useNotificationStats();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <Card key={i}>
            <CardContent className="pt-6">
              <Skeleton className="h-8 w-16 mb-2" />
              <Skeleton className="h-4 w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    { label: 'Total', value: stats?.total || 0, icon: Bell, color: 'text-foreground' },
    { label: 'Entregues', value: stats?.delivered || 0, icon: CheckCircle2, color: 'text-success' },
    { label: 'Enviados', value: stats?.sent || 0, icon: Send, color: 'text-info' },
    { label: 'Pendentes', value: stats?.pending || 0, icon: Clock, color: 'text-warning' },
    { label: 'Falhas', value: stats?.failed || 0, icon: XCircle, color: 'text-destructive' },
  ];

  return (
    <div className="space-y-3">
      {statsError && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>
            Não foi possível carregar os totais, os números abaixo podem estar zerados.{' '}
            {statsError.message}
          </span>
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => refetchStats()}>
            Tentar novamente
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className={cn('text-2xl font-bold', card.color)}>{card.value}</p>
                  <p className="text-sm text-muted-foreground">{card.label}</p>
                </div>
                <card.icon className={cn('w-8 h-8', card.color, 'opacity-50')} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
