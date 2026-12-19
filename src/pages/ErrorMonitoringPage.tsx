import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { QueryState } from '@/components/ui/query-state';
import {
  Bug, AlertTriangle, AlertOctagon, Search, CheckCircle2,
  XCircle, Clock, Eye, EyeOff, RefreshCw, BarChart3, Layers, Trash2
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  useErrorLogs,
  useResolveError,
  useErrorStats,
  useDeleteErrorLog,
  type RuntimeErrorLog,
} from '@/hooks/useErrorLogs';
import { usePermissions } from '@/hooks/usePermissions';
import { formatDistanceToNow, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

const severityConfig: Record<string, { color: string; icon: React.ElementType; label: string }> = {
  warning: { color: 'bg-warning/10 text-warning border-warning/30', icon: AlertTriangle, label: 'Warning' },
  error: { color: 'bg-destructive/10 text-destructive border-destructive/30', icon: Bug, label: 'Error' },
  critical: { color: 'bg-destructive/20 text-destructive border-destructive/50', icon: AlertOctagon, label: 'Critical' },
};

const sourceLabels: Record<string, string> = {
  'react-boundary': 'React Boundary',
  'unhandled-error': 'Unhandled Error',
  'unhandled-rejection': 'Promise Rejection',
  'network': 'Network',
  'chunk-load': 'Chunk Load',
  'manual': 'Manual',
};

function StatsCards() {
  const { data: stats, isLoading, error: statsError } = useErrorStats();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  const cards = [
    { label: 'Não Resolvidos', value: stats?.unresolved ?? 0, icon: XCircle, accent: 'text-destructive' },
    { label: 'Críticos', value: stats?.critical ?? 0, icon: AlertOctagon, accent: 'text-destructive' },
    { label: 'Últimas 24h', value: stats?.last24hCount ?? 0, icon: Clock, accent: 'text-warning' },
    { label: 'Ocorrências Totais', value: stats?.totalOccurrences ?? 0, icon: Layers, accent: 'text-muted-foreground' },
  ];

  return (
    <div className="space-y-3">
      {statsError && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>Não foi possível carregar os números do topo, os valores abaixo podem estar zerados. {statsError.message}</span>
        </div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map((card) => (
        <Card key={card.label} className="border-border/50">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">{card.label}</p>
                <p className={`text-2xl font-bold ${card.accent}`}>{card.value}</p>
              </div>
              <card.icon className={`h-5 w-5 ${card.accent} opacity-60`} />
            </div>
          </CardContent>
        </Card>
      ))}
      </div>
    </div>
  );
}

function ErrorRow({
  error,
  onResolve,
  onDelete,
}: {
  error: RuntimeErrorLog;
  onResolve: (id: string, resolved: boolean) => void;
  /** Sem permissao de exclusao (RLS so deixa admin apagar) a prop nao vem e o botao some. */
  onDelete?: (error: RuntimeErrorLog) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const config = severityConfig[error.severity] ?? severityConfig.error;
  const Icon = config.icon;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className={`border rounded-lg p-4 transition-colors ${error.resolved ? 'opacity-60 border-border/30' : 'border-border'}`}
    >
      <div className="flex items-start gap-3">
        <div className={`p-1.5 rounded-md ${config.color}`}>
          <Icon className="h-4 w-4" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span title={error.error_name} className="font-semibold text-sm text-foreground truncate">{error.error_name}</span>
            <Badge variant="outline" className="text-xs px-1.5">
              {sourceLabels[error.source] ?? error.source}
            </Badge>
            {error.occurrence_count > 1 && (
              <Badge variant="secondary" className="text-xs px-1.5">
                ×{error.occurrence_count}
              </Badge>
            )}
            {error.resolved && (
              <Badge className="bg-accent/50 text-accent-foreground border-accent/30 text-xs">
                <CheckCircle2 aria-hidden="true" className="h-3 w-3 mr-1" />
                Resolvido
              </Badge>
            )}
          </div>

          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{error.error_message}</p>

          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
            <span>
              Visto {formatDistanceToNow(new Date(error.last_seen_at), { addSuffix: true, locale: ptBR })}
            </span>
            {error.url && (
              <span title={new URL(error.url).pathname} className="truncate max-w-[200px]">{new URL(error.url).pathname}</span>
            )}
            {error.app_version && <span>v{error.app_version}</span>}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <EyeOff aria-hidden="true" className="h-3.5 w-3.5" /> : <Eye aria-hidden="true" className="h-3.5 w-3.5" />}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0"
            onClick={() => onResolve(error.id, !error.resolved)}
          >
            {error.resolved ? <XCircle aria-hidden="true" className="h-3.5 w-3.5" /> : <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-primary" />}
          </Button>
          {onDelete && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0 text-destructive hover:text-destructive"
              onClick={() => onDelete(error)}
              aria-label={`Excluir ${error.error_name}`}
              title="Excluir registro"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 pt-3 border-t border-border/50 space-y-2">
              {error.stack_trace && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Stack Trace</p>
                  <pre className="text-xs bg-muted/50 p-2 rounded overflow-x-auto max-h-40 text-foreground/80">
                    {error.stack_trace}
                  </pre>
                </div>
              )}
              {error.component_stack && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Component Stack</p>
                  <pre className="text-xs bg-muted/50 p-2 rounded overflow-x-auto max-h-32 text-foreground/80">
                    {error.component_stack}
                  </pre>
                </div>
              )}
              <div className="flex gap-4 text-xs text-muted-foreground">
                <span>ID: {error.error_id}</span>
                <span>Fingerprint: {error.fingerprint}</span>
                <span>Primeiro: {format(new Date(error.first_seen_at), 'dd/MM HH:mm', { locale: ptBR })}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function ErrorMonitoringPage() {
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState<string>('all');
  const [source, setSource] = useState<string>('all');
  const [showResolved, setShowResolved] = useState(false);
  const [errorParaExcluir, setErrorParaExcluir] = useState<RuntimeErrorLog | null>(null);
  const { isAdmin } = usePermissions();

  const { data: errors, isLoading, refetch, error: logsError } = useErrorLogs({
    severity: severity !== 'all' ? severity : undefined,
    source: source !== 'all' ? source : undefined,
    resolved: showResolved ? undefined : false,
    search: search || undefined,
  });

  const resolveError = useResolveError();
  const deleteError = useDeleteErrorLog();

  const handleResolve = (id: string, resolved: boolean) => {
    resolveError.mutate(
      { errorId: id, resolved },
      {
        onSuccess: () => toast.success(resolved ? 'Erro marcado como resolvido' : 'Erro reaberto'),
      }
    );
  };

  // A policy "Admins can delete error logs" (migration 20260306010726, FOR DELETE
  // USING has_role(admin)) deixa so admin apagar, mas a rota e de manager: sem o
  // gate o botao sumiria da UI de ninguem e o DELETE voltaria 0 linhas em silencio.
  const handleDelete = () => {
    const alvo = errorParaExcluir;
    if (!alvo) return;
    deleteError.mutate(alvo.id, {
      onSuccess: () => {
        toast.success(`Registro de ${alvo.error_name} excluido`);
        setErrorParaExcluir(null);
      },
      onError: (erro) =>
        toast.error(
          erro instanceof Error ? erro.message : 'Nao foi possivel excluir o registro',
        ),
    });
  };

  return (
    <div className="space-y-6 p-1">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Bug aria-hidden="true" className="h-6 w-6 text-destructive" />
            Monitoramento de Erros
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Captura contínua de erros em runtime com deduplicação e agrupamento
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
          <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          Atualizar
        </Button>
      </div>

      <StatsCards />

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 aria-hidden="true" className="h-4 w-4" />
              Erros ({errors?.length ?? 0})
            </CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search aria-hidden="true" className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Buscar erro..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9 w-48"
                />
              </div>
              <Select value={severity} onValueChange={setSeverity}>
                <SelectTrigger aria-label="Severidade" className="h-9 w-32">
                  <SelectValue placeholder="Severidade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
              <Select value={source} onValueChange={setSource}>
                <SelectTrigger aria-label="Fonte" className="h-9 w-40">
                  <SelectValue placeholder="Fonte" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas fontes</SelectItem>
                  <SelectItem value="react-boundary">React Boundary</SelectItem>
                  <SelectItem value="unhandled-error">Unhandled Error</SelectItem>
                  <SelectItem value="unhandled-rejection">Promise Rejection</SelectItem>
                  <SelectItem value="chunk-load">Chunk Load</SelectItem>
                  <SelectItem value="network">Network</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant={showResolved ? 'secondary' : 'outline'}
                size="sm"
                className="h-9 gap-1.5"
                onClick={() => setShowResolved(!showResolved)}
              >
                {showResolved ? <Eye aria-hidden="true" className="h-3.5 w-3.5" /> : <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />}
                Resolvidos
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <QueryState isLoading loadingText="Carregando erros..." />
          ) : logsError ? (
            <QueryState
              isError
              error={logsError}
              onRetry={() => { void refetch(); }}
              errorText="Não foi possível carregar os erros"
            />
          ) : errors?.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <CheckCircle2 aria-hidden="true" className="h-12 w-12 mb-3 text-primary" />
              <p className="text-lg font-medium">Nenhum erro encontrado</p>
              <p className="text-sm">O sistema está funcionando sem erros detectados</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {errors?.map((error) => (
                    <ErrorRow
                      key={error.id}
                      error={error}
                      onResolve={handleResolve}
                      onDelete={isAdmin() ? setErrorParaExcluir : undefined}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={errorParaExcluir !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setErrorParaExcluir(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir registro de erro</AlertDialogTitle>
            <AlertDialogDescription>
              {errorParaExcluir
                ? `Isso apaga "${errorParaExcluir.error_name}" e as ${errorParaExcluir.occurrence_count} ocorrencias agrupadas nele. Nao da para desfazer.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteError.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(evento) => {
                evento.preventDefault();
                handleDelete();
              }}
              disabled={deleteError.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteError.isPending && <RefreshCw aria-hidden="true" className="w-4 h-4 mr-2 animate-spin" />}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
