import { Route as RouteIcon } from 'lucide-react';
import { QueryState } from '@/components/ui/query-state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  useNotificationRoutes,
} from '@/hooks/useMessaging';
import { RouteRow } from './RouteRow';

export function RoutesTab() {
  const routes = useNotificationRoutes();

  if (routes.isLoading) return <QueryState isLoading />;
  if (routes.isError) {
    return <QueryState isError error={routes.error as Error} onRetry={() => routes.refetch()} />;
  }

  const list = routes.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RouteIcon aria-hidden="true" className="h-5 w-5" /> Rotas por evento
        </CardTitle>
        <CardDescription>
          Ordem dos canais, prazo de fallback e exigência de resposta. Desligar a rota silencia o
          evento sem perder o histórico.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <QueryState isEmpty={list.length === 0} emptyText="Nenhuma rota configurada.">
          <div className="space-y-3">
            {list.map((route) => (
              <RouteRow key={`${route.event}-${route.role}`} route={route} />
            ))}
          </div>
        </QueryState>
      </CardContent>
    </Card>
  );
}

