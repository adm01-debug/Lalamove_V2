import { Database, RefreshCw, CheckCircle2, AlertTriangle, AlertCircle, Clock, Activity, BarChart3, Loader2, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { QueryState } from '@/components/ui/query-state';
import { useCacheStats, useCacheViews, useRefreshCache, useAutoRefreshCache, CacheView } from '@/hooks/useCacheViews';
import { useCachedStats, useDashboardSummary, useTopDrivers } from '@/hooks/useCachedStats';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useState } from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import { CacheRefreshHistoryCard } from './cacheMonitoring/CacheRefreshHistoryCard';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const TABLE_DESCRIPTIONS: Record<string, { label: string; description: string; icon: typeof Database }> = {
  driver_stats_cache: { label: 'Estatísticas Motoristas', description: 'Cache de estatísticas dos motoristas', icon: Database },
  delivery_metrics_cache: { label: 'Métricas de Entrega', description: 'Métricas de entregas agregadas', icon: Activity },
  hourly_metrics_cache: { label: 'Métricas por Hora', description: 'Cache de métricas horárias', icon: BarChart3 },
  lalamove_orders: { label: 'Pedidos Lalamove', description: 'Pedidos de entrega ativos e histórico', icon: Database },
  drivers: { label: 'Motoristas', description: 'Cadastro e status dos motoristas', icon: Database },
  alerts: { label: 'Alertas', description: 'Alertas do sistema e notificações', icon: AlertTriangle },
  driver_evaluations: { label: 'Avaliações', description: 'Avaliações de risco dos motoristas', icon: Activity },
  driver_incidents: { label: 'Incidentes', description: 'Registro de incidentes e ocorrências', icon: AlertTriangle },
  active_tracking: { label: 'Rastreamento Ativo', description: 'Posições em tempo real dos motoristas', icon: Activity },
  webhook_events: { label: 'Eventos Webhook', description: 'Eventos recebidos via webhook', icon: BarChart3 },
  driver_approval_queue: { label: 'Fila de Aprovações', description: 'Motoristas aguardando aprovação', icon: Clock }
};

function getStatusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'success': return 'default';
    case 'stale': return 'secondary';
    case 'failed': return 'destructive';
    default: return 'outline';
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'success': return 'Atualizado';
    case 'stale': return 'Desatualizado';
    case 'failed': return 'Falha';
    default: return 'Desconhecido';
  }
}

type MetricaTop = 'total_deliveries' | 'avg_rating';

const METRICAS_TOP: { value: MetricaTop; label: string }[] = [
  { value: 'total_deliveries', label: 'Mais entregas' },
  { value: 'avg_rating', label: 'Melhor avaliação' },
];

/** Valor exibido ao lado do nome, conforme a métrica escolhida no seletor. */
function valorDaMetrica(valor: number, metrica: MetricaTop): string {
  if (metrica === 'avg_rating') {
    return valor > 0 ? `${valor.toFixed(1)} ★` : 'sem nota';
  }
  return `${valor} entregas`;
}

export function CacheMonitoringPage() {
  // A policy "Admins read cache refresh log" (migration 20261123150000) so deixa
  // admin ler `cache_refresh_log`, e esta rota e de manager (src/App.tsx:179):
  // sem o gate o card apareceria vazio para o manager sem explicar por que.
  const { isAdmin } = usePermissions();
  const ehAdmin = isAdmin();
  const { data: stats, isLoading: statsLoading, isError: statsFailed, error: statsError, refetch } = useCacheStats();
  const { data: views, isLoading: viewsLoading } = useCacheViews();
  const { data: cachedData } = useCachedStats();
  const summary = useDashboardSummary();
  const refreshCache = useRefreshCache();
  // Atualização automática das views velhas (ex.: dashboard deixado aberto o dia
  // inteiro). Desligada por padrão: o admin liga aqui e o timer respeita a escolha.
  const [autoAtualizar, setAutoAtualizar] = useState(false);
  useAutoRefreshCache(30, autoAtualizar);
  // Ranking do card "Motoristas no Cache": a metrica e escolhida aqui e resolvida
  // no banco (`useTopDrivers`), entao trocar de metrica nao recarrega a pagina.
  const [metricaTop, setMetricaTop] = useState<MetricaTop>('total_deliveries');
  const { data: topDrivers = [] } = useTopDrivers(metricaTop, 5);
  // Rede de seguranca: sem o ranking (papel sem acesso ou falha da RPC), o card
  // cai na lista por total de entregas que ele ja mostrava antes.
  const rankingMotoristas = topDrivers.length > 0 ? topDrivers : null;

  const isLoading = statsLoading || viewsLoading;

  const handleRefreshAll = async () => {
    await refreshCache.mutateAsync(undefined);
    await refetch();
  };

  const handleRefreshTable = async (tableName: string) => {
    await refreshCache.mutateAsync(tableName);
    await refetch();
  };

  const totalViews = stats?.length || 0;
  const healthyViews = stats?.filter(s => s.status === 'success' && !s.is_stale).length || 0;
  const staleViews = stats?.filter(s => s.is_stale).length || 0;
  const failedViews = stats?.filter(s => s.status === 'failed').length || 0;

  const healthPercentage = totalViews > 0 
    ? Math.round((healthyViews / totalViews) * 100) 
    : 0;

  // "Última verificação" e a mais recente entre as views, nao a primeira em
  // ordem alfabetica (que podia estar horas atras).
  const lastChecked = stats?.reduce<string | null>(
    (maior, s) => (s.last_refresh && (!maior || s.last_refresh > maior) ? s.last_refresh : maior),
    null,
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-foreground mb-1">Monitoramento de Cache</h2>
          <p className="text-sm text-muted-foreground">Status em tempo real das tabelas monitoradas</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch
              id="cache-auto-refresh"
              checked={autoAtualizar}
              onCheckedChange={setAutoAtualizar}
            />
            <Label htmlFor="cache-auto-refresh" className="text-sm text-muted-foreground cursor-pointer">
              Atualização automática (30 min)
            </Label>
          </div>
          <Button onClick={handleRefreshAll} disabled={refreshCache.isPending} className="gap-2">
            <RefreshCw aria-hidden="true" className={cn("h-4 w-4", refreshCache.isPending && "animate-spin")} />
            Atualizar Tudo
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Tabelas Monitoradas</p>
                <p className="text-3xl font-bold text-foreground">{totalViews}</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center">
                <Database aria-hidden="true" className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Saudáveis</p>
                <p className="text-3xl font-bold text-success">{healthyViews}</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-success/20 flex items-center justify-center">
                <CheckCircle2 aria-hidden="true" className="h-6 w-6 text-success" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Desatualizadas</p>
                <p className="text-3xl font-bold text-warning">{staleViews}</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-warning/20 flex items-center justify-center">
                <Clock aria-hidden="true" className="h-6 w-6 text-warning" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Com Falha</p>
                <p className="text-3xl font-bold text-destructive">{failedViews}</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-destructive/20 flex items-center justify-center">
                <AlertTriangle aria-hidden="true" className="h-6 w-6 text-destructive" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {(staleViews > 0 || failedViews > 0) && (
        <Alert variant={failedViews > 0 ? 'destructive' : 'default'}>
          <AlertCircle aria-hidden="true" className="h-4 w-4" />
          <AlertTitle>
            {failedViews > 0
              ? `${failedViews} tabela(s) com falha na última atualização`
              : `${staleViews} tabela(s) desatualizada(s)`}
          </AlertTitle>
          <AlertDescription>
            {failedViews > 0
              ? 'Use "Atualizar Tudo" para tentar novamente. Se a falha persistir, verifique os logs da função refresh_cache_view.'
              : 'Os dados ainda são servidos do cache. Atualize para refletir o estado atual do banco.'}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Saúde Geral do Cache</CardTitle>
              <CardDescription>
                Última verificação: {lastChecked 
                  ? formatDistanceToNow(new Date(lastChecked), { addSuffix: true, locale: ptBR })
                  : 'Nunca'}
              </CardDescription>
            </div>
            <Badge variant={healthPercentage >= 80 ? 'default' : healthPercentage >= 50 ? 'secondary' : 'destructive'}>
              {healthPercentage}% saudável
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={healthPercentage} className="h-3" />
        </CardContent>
      </Card>

      {ehAdmin && <CacheRefreshHistoryCard />}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {statsFailed ? (
          <QueryState isError error={statsError} onRetry={refetch} />
        ) : isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6"><div className="h-20 bg-muted rounded" /></CardContent>
            </Card>
          ))
        ) : (
          views?.map((view: CacheView) => {
            const config = TABLE_DESCRIPTIONS[view.view_name] || { label: view.view_name, description: 'Tabela do sistema', icon: Database };
            const Icon = config.icon;

            return (
              <Card key={view.view_name} className="transition-all hover:shadow-lg">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
                      <Icon className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <Badge variant={getStatusVariant(view.refresh_status)} className="text-xs">
                      {getStatusLabel(view.refresh_status)}
                    </Badge>
                  </div>
                  <CardTitle className="text-base mt-2">{config.label}</CardTitle>
                  <CardDescription className="text-xs line-clamp-2">{config.description}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Registros</span>
                      <span className="font-semibold text-foreground">{view.row_count.toLocaleString('pt-BR')}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Latência</span>
                      <span className="text-xs font-mono">{view.refresh_duration_ms}ms</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Última atualização</span>
                      <span className="text-xs text-muted-foreground">
                        {view.last_refresh
                          ? formatDistanceToNow(new Date(view.last_refresh), { addSuffix: true, locale: ptBR })
                          : 'Nunca'}
                      </span>
                    </div>
                    <Button variant="outline" size="sm" className="w-full mt-2" onClick={() => handleRefreshTable(view.view_name)} disabled={refreshCache.isPending}>
                      {refreshCache.isPending ? <Loader2 aria-hidden="true" className="h-3 w-3 mr-2 animate-spin" /> : <RefreshCw aria-hidden="true" className="h-3 w-3 mr-2" />}
                      Atualizar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base">Motoristas no Cache</CardTitle>
                <CardDescription>{cachedData.driverStats.length} motoristas cacheados</CardDescription>
              </div>
              <Select value={metricaTop} onValueChange={(v) => setMetricaTop(v as MetricaTop)}>
                <SelectTrigger className="h-8 w-[150px] text-xs" aria-label="Métrica do ranking de motoristas">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {METRICAS_TOP.map((m) => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {rankingMotoristas
                ? rankingMotoristas.map((driver) => (
                    <div key={driver.id} className="flex justify-between text-sm">
                      <span title={driver.name} className="truncate flex-1">{driver.name}</span>
                      <span className="text-muted-foreground">{valorDaMetrica(driver.metric_value, metricaTop)}</span>
                    </div>
                  ))
                : cachedData.driverStats.slice(0, 5).map((driver) => (
                    <div key={driver.id} className="flex justify-between text-sm">
                      <span title={driver.name} className="truncate flex-1">{driver.name}</span>
                      <span className="text-muted-foreground">{driver.total_deliveries} entregas</span>
                    </div>
                  ))}
              {cachedData.driverStats.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhum motorista no cache.</p>
              )}
              {!rankingMotoristas && cachedData.driverStats.length > 0 && (
                <p className="text-xs text-muted-foreground">Ranking indisponível; lista por total de entregas.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Métricas de Entrega</CardTitle>
            <CardDescription>{cachedData.deliveryMetrics.length} dias de métricas</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {cachedData.deliveryMetrics.slice(0, 5).map((metric) => (
                <div key={metric.date} className="flex justify-between text-sm">
                  <span>{new Date(metric.date).toLocaleDateString('pt-BR')}</span>
                  <span className="text-muted-foreground">{metric.total_orders} pedidos</span>
                </div>
              ))}
              {cachedData.deliveryMetrics.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhuma métrica no cache.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resumo de Performance</CardTitle>
            <CardDescription>Métricas agregadas do cache</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Motoristas com entregas no cache</span>
                </div>
                <span className="text-sm font-medium">{summary.activeDrivers}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Pedidos (7d)</span>
                </div>
                <span className="text-sm font-medium">{summary.totalOrders}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Taxa de Conclusão</span>
                </div>
                <span className="text-sm font-medium">
                  {summary.totalOrders > 0 ? Math.round((summary.completedOrders / summary.totalOrders) * 100) : 0}%
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default CacheMonitoringPage;
