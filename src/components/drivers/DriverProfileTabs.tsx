import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Package, CheckCircle2, Star, Target, Zap, AlertTriangle, Ban, TrendingUp, TrendingDown, Award, Activity, History, User, ShieldAlert } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import type { DriverWithIncidents } from '@/hooks/useDrivers';
import { useDriverIncidents } from '@/hooks/useIncidents';
import { useLatestDriverEvaluation } from '@/hooks/useDriverEvaluations';
import { QueryState } from '@/components/ui/query-state';
import { severityConfig, typeIcons, typeLabels } from '@/pages/incidents/incidentLabels';
import { toneClasses } from '@/lib/toneClasses';

interface TabContentProps {
  driver: DriverWithIncidents;
  completionRate: number;
  failureRate: number;
  failedDeliveries: number;
}

/** Nivel de risco da ultima avaliacao da edge `evaluate-driver`. */
const riscoConfig: Record<string, { rotulo: string; classe: string }> = {
  LOW: { rotulo: 'Baixo', classe: 'bg-success/10 text-success border-success/30' },
  MEDIUM: { rotulo: 'Médio', classe: 'bg-warning/10 text-warning border-warning/30' },
  HIGH: { rotulo: 'Alto', classe: 'bg-destructive/10 text-destructive border-destructive/30' },
  CRITICAL: { rotulo: 'Crítico', classe: 'bg-destructive/20 text-destructive border-destructive/50' },
};

/**
 * `useCreateEvaluation` ja invalidava `['driver-evaluation-latest', driverId]`
 * (useDriverEvaluations.ts:118) para um leitor que nao existia: a aba Visao Geral
 * mostrava so a nota externa da Lalamove, nunca o risco avaliado aqui dentro.
 */
function UltimaAvaliacao({ driverId }: { driverId: string }) {
  const { data: avaliacao, isLoading, isError, error, refetch } = useLatestDriverEvaluation(driverId);

  return (
    <Card variant="glass">
      <CardContent className="p-4 space-y-3">
        <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <ShieldAlert aria-hidden="true" className="w-4 h-4 text-primary" />Última avaliação de risco
        </h4>

        {isLoading ? (
          <QueryState isLoading loadingText="Carregando avaliação..." />
        ) : isError ? (
          <QueryState
            isError
            error={error}
            onRetry={() => {
              void refetch();
            }}
            errorText="Não foi possível carregar a avaliação"
          />
        ) : !avaliacao ? (
          <p className="text-sm text-muted-foreground">
            Motorista ainda não avaliado. Use <span className="font-medium">Avaliar motorista</span> na
            tela de Avaliações.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={riscoConfig[avaliacao.riskLevel]?.classe}>
                Risco {riscoConfig[avaliacao.riskLevel]?.rotulo ?? avaliacao.riskLevel}
              </Badge>
              <span className="text-sm font-semibold text-foreground">
                {avaliacao.riskScore.toFixed(1)}
              </span>
              <span className="text-xs text-muted-foreground">
                {format(avaliacao.evaluatedAt, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </span>
              {avaliacao.autoBlocked && <Badge variant="destructive">Bloqueado na avaliação</Badge>}
              {avaliacao.requiresManual && <Badge variant="secondary">Exige análise manual</Badge>}
            </div>

            {avaliacao.recommendation && (
              <p className="text-sm text-muted-foreground">{avaliacao.recommendation}</p>
            )}
            {avaliacao.actionRequired && (
              <p className="text-sm font-medium text-foreground">{avaliacao.actionRequired}</p>
            )}
            {avaliacao.riskReasons.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
                {avaliacao.riskReasons.map((motivo) => (
                  <li key={motivo}>{motivo}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function OverviewTab({ driver, completionRate, failureRate }: TabContentProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: Package, label: 'Total Entregas', value: driver.totalDeliveries, color: 'primary' },
          { icon: CheckCircle2, label: 'Completadas', value: driver.completedDeliveries, color: 'success' },
          { icon: Star, label: 'Avaliação', value: driver.rating.toFixed(1), color: 'warning', suffix: '/5' },
          { icon: Target, label: 'Taxa Sucesso', value: `${completionRate.toFixed(1)}%`, color: 'accent' },
        ].map((stat, index) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}>
            <Card variant="glass" className="overflow-hidden">
              <CardContent className="p-4">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center mb-3", toneClasses(stat.color).bg10)}>
                  <stat.icon className={cn("w-5 h-5", toneClasses(stat.color).text)} />
                </div>
                <p className="text-2xl font-bold text-foreground">
                  {stat.value}{stat.suffix && <span className="text-sm text-muted-foreground">{stat.suffix}</span>}
                </p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <Card variant="glass">
        <CardContent className="p-4 space-y-4">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Zap aria-hidden="true" className="w-4 h-4 text-primary" />Desempenho Acumulado
          </h4>
          {/* Etapa 142: aqui havia um sparkline de 12 pontos gerado por Math.random().
              Nao existe serie historica de performance por motorista no banco, entao o
              grafico saiu em vez de ser inventado; os numeros reais ficam abaixo. */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Taxa de Sucesso</span>
                <span className="font-semibold text-success">{completionRate.toFixed(1)}%</span>
              </div>
              <Progress value={completionRate} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Taxa de Falha</span>
                <span className="font-semibold text-destructive">{failureRate.toFixed(1)}%</span>
              </div>
              <Progress value={failureRate} className="h-2 [&>div]:bg-destructive" />
            </div>
          </div>
        </CardContent>
      </Card>

      <UltimaAvaliacao driverId={driver.id} />

      <AnimatePresence>
        {driver.incidentCount > 0 && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Card variant="glass" className="border-destructive/30 bg-destructive/5">
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-destructive/10 flex items-center justify-center flex-shrink-0">
                    <AlertTriangle aria-hidden="true" className="w-6 h-6 text-destructive" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-destructive mb-1">
                      {driver.incidentCount} Incidente{driver.incidentCount > 1 ? 's' : ''} Não Resolvido{driver.incidentCount > 1 ? 's' : ''}
                    </h4>
                    <p className="text-sm text-muted-foreground">Este motorista possui incidentes pendentes.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {driver.status === 'BLACKLIST' && driver.blacklistReason && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Card variant="glass" className="border-destructive/30 bg-destructive/5">
              <CardContent className="p-4">
                <h4 className="text-sm font-semibold text-destructive mb-2 flex items-center gap-2">
                  <Ban aria-hidden="true" className="w-4 h-4" />Motivo da Blacklist
                </h4>
                <p className="text-sm text-muted-foreground">{driver.blacklistReason}</p>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PerformanceTab({ driver, completionRate, failedDeliveries }: TabContentProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <Card variant="glass">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-muted-foreground">Entregas Completadas</span>
              <Badge variant="success">{driver.completedDeliveries}</Badge>
            </div>
            <p className="text-3xl font-bold text-foreground">{driver.completedDeliveries}</p>
          </CardContent>
        </Card>
        <Card variant="glass">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-muted-foreground">Entregas Pendentes</span>
              <Badge variant="destructive">{failedDeliveries}</Badge>
            </div>
            <p className="text-3xl font-bold text-foreground">{failedDeliveries}</p>
          </CardContent>
        </Card>
      </div>

      <Card variant="glass">
        <CardContent className="p-4 space-y-4">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Award aria-hidden="true" className="w-4 h-4 text-warning" />Indicadores de Desempenho
          </h4>
          <div className="space-y-3">
            {[
              { label: 'Pontualidade', value: Math.max(0, 100 - driver.riskScore * 5), trend: 'up' as const },
              { label: 'Satisfação do Cliente', value: (driver.rating / 5) * 100, trend: driver.rating >= 4 ? 'up' as const : 'down' as const },
              { label: 'Taxa de Conclusão', value: completionRate, trend: completionRate >= 85 ? 'up' as const : 'down' as const },
            ].map((metric) => (
              <div key={metric.label} className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-muted-foreground">{metric.label}</span>
                    <div className="flex items-center gap-1">
                      {metric.trend === 'up' ? <TrendingUp aria-hidden="true" className="w-3 h-3 text-success" /> : <TrendingDown aria-hidden="true" className="w-3 h-3 text-destructive" />}
                      <span className="text-sm font-semibold">{metric.value.toFixed(0)}%</span>
                    </div>
                  </div>
                  <Progress
                    value={metric.value}
                    className={cn("h-2", metric.value >= 80 && "[&>div]:bg-success", metric.value >= 50 && metric.value < 80 && "[&>div]:bg-warning", metric.value < 50 && "[&>div]:bg-destructive")}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function HistoryTab({ driver }: Pick<TabContentProps, 'driver'>) {
  return (
    <div className="space-y-4">
      <Card variant="glass">
        <CardContent className="p-4">
          <h4 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <History aria-hidden="true" className="w-4 h-4 text-primary" />Atividade Recente
          </h4>
          <div className="space-y-4">
            {driver.lastActiveAt && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-info/10 flex items-center justify-center flex-shrink-0">
                  <Activity aria-hidden="true" className="w-4 h-4 text-info" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Última Atividade</p>
                  <p className="text-xs text-muted-foreground">{format(new Date(driver.lastActiveAt), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}</p>
                </div>
              </div>
            )}
            {driver.updatedAt && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-warning/10 flex items-center justify-center flex-shrink-0">
                  <Target aria-hidden="true" className="w-4 h-4 text-warning" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Última Atualização</p>
                  <p className="text-xs text-muted-foreground">{format(new Date(driver.updatedAt), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}</p>
                </div>
              </div>
            )}
            {driver.createdAt && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <User aria-hidden="true" className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Cadastrado</p>
                  <p className="text-xs text-muted-foreground">{format(new Date(driver.createdAt), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function IncidentsTab({ driverId }: { driverId: string }) {
  const { data: incidents = [], isLoading, isError, error, refetch } = useDriverIncidents(driverId);

  return (
    <QueryState
      isLoading={isLoading}
      isError={isError}
      error={error}
      onRetry={() => refetch()}
      isEmpty={incidents.length === 0}
      loadingText="Carregando incidentes..."
      errorText="Não foi possível carregar os incidentes."
      emptyText="Nenhum incidente registrado para este motorista."
    >
      <div className="space-y-3">
        {incidents.map((incident) => {
          const severity = severityConfig[incident.severity] ?? severityConfig.LOW;
          const TypeIcon = typeIcons[incident.type] ?? AlertTriangle;
          return (
            <Card key={incident.id} variant="glass" className={cn('border', severity.border)}>
              <CardContent className="p-4 flex items-start gap-3">
                <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0', severity.bg)}>
                  <TypeIcon className={cn('w-4 h-4', severity.color)} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-foreground">{typeLabels[incident.type] || incident.type}</p>
                    <Badge variant={severity.variant}>{severity.label}</Badge>
                    <Badge variant={incident.resolved ? 'success' : 'outline'}>{incident.resolved ? 'Resolvido' : 'Pendente'}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1 break-words">{incident.description}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {format(incident.createdAt, "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
                    {incident.resolved && incident.resolutionNotes ? ` · ${incident.resolutionNotes}` : ''}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </QueryState>
  );
}
