import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PullToRefresh } from '@/components/ui/pull-to-refresh';
import { DataRefreshIndicator } from '@/components/ui/data-refresh-indicator';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { DataErrorBanner } from '@/components/ui/data-error-banner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Shield,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  History,
  Loader2,
  RefreshCw,
  Zap,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  WifiOff,
} from 'lucide-react';
import {
  usePendingApprovals,
  useApprovalHistory,
  useApprovalStats,
  useApprovalActions,
} from '@/hooks/usePendingApprovals';
import { AchievementPoints, useApprovalAchievements } from '@/hooks/useAchievementsSystem';
import { useApprovalRealtime } from '@/hooks/useApprovalRealtime';
import { DriverApproval } from '@/types';
import { cn } from '@/lib/utils';
import { useQueryClient } from '@tanstack/react-query';
import { ApprovalCard, HistoryCard } from './approvals/ApprovalCard';
import { PermanentDecisionDialog } from './approvals/PermanentDecisionDialog';
import { SwipeableApprovalCard } from '@/components/approvals/SwipeableApprovalCard';
import { useIsMobile } from '@/hooks/use-mobile';
import { qk } from '@/lib/queryKeys';
import { useHighlightParam } from '@/hooks/useHighlightParam';
import { useHighlightScroll } from '@/hooks/useHighlightScroll';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';
import { proximoDaFila } from '@/lib/filaAprovacoes';
import { decidirAtalhoFila, vizinhoNaFila } from '@/lib/atalhosFila';
import { toast } from 'sonner';
import { useOfflineStorage, OfflineSyncManager } from '@/hooks/useOfflineStorage';
import { Link } from 'react-router-dom';
import { SYNC_PENDING_ACTIONS_EVENT } from '@/hooks/useServiceWorker';

const ABA_VALIDAS = ['pending', 'history'] as const;

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
  exit: { opacity: 0, x: -50, transition: { duration: 0.3 } },
};

/** Classes literais por tom — interpolação `text-${cor}` não gera CSS no Tailwind. */
const STAT_TONES: Record<
  string,
  { gradient: string; background: string; border: string; text: string }
> = {
  warning: {
    gradient: 'from-warning to-warning/50',
    background: 'bg-warning/10',
    border: 'border-warning/30',
    text: 'text-warning',
  },
  success: {
    gradient: 'from-success to-success/50',
    background: 'bg-success/10',
    border: 'border-success/30',
    text: 'text-success',
  },
  destructive: {
    gradient: 'from-destructive to-destructive/50',
    background: 'bg-destructive/10',
    border: 'border-destructive/30',
    text: 'text-destructive',
  },
  accent: {
    gradient: 'from-accent to-accent/50',
    background: 'bg-accent/10',
    border: 'border-accent/30',
    text: 'text-accent',
  },
};

export function ApprovalsPage() {
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [permanent, setPermanent] = useState<{
    kind: 'whitelist' | 'blacklist';
    approval: DriverApproval;
  } | null>(null);
  const [page, setPage] = useState(1);
  // UX-133/UX-154: a aba e controlada (atalhos da fila valem so na lista de
  // pendentes) e vive na URL, para o F5 e o link copiado reabrirem a mesma aba.
  const [aba, setAba] = useSearchParamsState<string>('aba', 'pending', ABA_VALIDAS);
  // UX-132: o item em foco vive na URL (`?item=<id>`), para o F5 e o link copiado
  // reabrirem a mesma linha da fila.
  const [itemFoco, setItemFoco] = useSearchParamsState<string>('item', '');
  const queryClient = useQueryClient();
  const { data: pendingData, isLoading, error, refetch, isFetching } = usePendingApprovals(page);
  // Fora de linha a query falha: a lista cacheada mantem a fila visivel e as
  // decisoes passam a ser enfileiradas em vez de disparadas.
  const [cachedApprovals, setCachedApprovals] = useState<DriverApproval[]>([]);
  const {
    isOnline: isOnlineNow,
    pendingSync: pendingSyncCount,
    cacheData,
    getCachedData,
    queueAction,
  } = useOfflineStorage<DriverApproval>('pendingApprovals');
  const pendingApprovals = useMemo(
    () => (pendingData?.approvals?.length ? pendingData.approvals : cachedApprovals),
    [pendingData, cachedApprovals],
  );
  const totalPending = pendingData?.totalCount ?? pendingApprovals.length;
  const totalPages = pendingData?.totalPages ?? 1;

  // UX-146: `?highlight=<id>` vem da busca global. Esta página não tem modal de
  // detalhe, então rola até o card pedido e o destaca.
  const { highlightId, clearHighlight } = useHighlightParam();
  useHighlightScroll(highlightId);
  /**
   * WCAG 2.1.4 (Character Key Shortcuts): `a`/`x`/`j`/`k` sao teclas unicas sem
   * modificador. O criterio aceita tres remedios — desligar, remapear, ou valer
   * so com foco — e este ref implementa o terceiro: o listener vive na fila, nao
   * em `window`. Em `window`, letra solta no modo de navegacao do leitor de tela
   * (onde `k`, `x` e `a` sao navegacao rapida do NVDA/JAWS) aprovava ou
   * reprovava motorista sem o operador querer.
   */
  const filaRef = useRef<HTMLDivElement>(null);
  const highlightConsumidoRef = useRef(false);
  useEffect(() => {
    if (!highlightId || highlightConsumidoRef.current || !pendingApprovals.length) return;
    if (!pendingApprovals.some((a) => a.id === highlightId)) return;
    highlightConsumidoRef.current = true;
    clearHighlight();
  }, [highlightId, pendingApprovals, clearHighlight]);
  const {
    data: historyApprovals = [],
    isLoading: historyLoading,
    isError: historyError,
    refetch: refetchHistory,
  } = useApprovalHistory();
  const { data: stats } = useApprovalStats();
  const { approveMutation, rejectMutation, whitelistMutation, blacklistMutation } =
    useApprovalActions();
  const { onApprovalSuccess, onRejectionSuccess } = useApprovalAchievements();
  const isMobile = useIsMobile();
  useApprovalRealtime();

  const isProcessing =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    whitelistMutation.isPending ||
    blacklistMutation.isPending;
  // Decidir a última linha da página a deixa vazia: recua uma página em vez de
  // mostrar "nenhuma pendente" com o contador ainda cheio.
  const paginaExibida =
    pendingData && pendingData.approvals.length === 0 && totalPending > 0
      ? Math.max(1, Math.min(page - 1, totalPages))
      : page;
  // UX-132: o item da URL e o foco de quem decide -- rola ate ele e devolve o foco
  // do teclado, para o fluxo aprovar-seguinte nao exigir mouse.
  useEffect(() => {
    if (!itemFoco) return;
    const alvo = document.getElementById(`aprovacao-${itemFoco}`);
    if (!alvo) return;
    alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
    alvo.focus({ preventScroll: true });
  }, [itemFoco, pendingApprovals.length]);
  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: qk.pendingApprovals.all() });
    await queryClient.invalidateQueries({ queryKey: qk.approvalHistory.all() });
    setLastUpdated(new Date());
  }, [queryClient]);
  // Conquistas (etapa 170): riskScore do pedido vai de 0-100 e o hook espera 0-10.
  // UX-132: decidido o item, o foco anda para quem assume o lugar dele.
  const avancarNaFila = useCallback(
    (decidido: DriverApproval) => {
      setItemFoco(proximoDaFila(pendingData?.approvals ?? [], decidido.id)?.id ?? '');
    },
    [pendingData, setItemFoco],
  );
  const handleApprove = useCallback(
    (approval: DriverApproval, notes?: string) => {
      if (!isOnlineNow) {
        void queueAction('approve', 'approval', approval.id, {
          driverId: approval.driverId,
          riskScore: approval.riskScore,
          notes,
        });
        toast.info('Sem conexao: aprovacao guardada e sera enviada quando o sinal voltar.');
        return;
      }
      approveMutation.mutate(
        { approvalId: approval.id, driverId: approval.driverId, notes },
        {
          onSuccess: () => {
            onApprovalSuccess(approval.riskScore / 10);
            avancarNaFila(approval);
          },
        },
      );
    },
    [approveMutation, onApprovalSuccess, avancarNaFila, isOnlineNow, queueAction],
  );
  const handleReject = useCallback(
    (approval: DriverApproval, notes?: string) => {
      if (!isOnlineNow) {
        void queueAction('reject', 'approval', approval.id, {
          driverId: approval.driverId,
          riskScore: approval.riskScore,
          notes,
        });
        toast.info('Sem conexao: reprovacao guardada e sera enviada quando o sinal voltar.');
        return;
      }
      rejectMutation.mutate(
        { approvalId: approval.id, driverId: approval.driverId, notes },
        {
          onSuccess: () => {
            onRejectionSuccess(approval.riskScore / 10);
            avancarNaFila(approval);
          },
        },
      );
    },
    [rejectMutation, onRejectionSuccess, avancarNaFila, isOnlineNow, queueAction],
  );
  const handleWhitelist = (approval: DriverApproval) => {
    setPermanent({ kind: 'whitelist', approval });
  };
  const handleBlacklist = (approval: DriverApproval) => {
    setPermanent({ kind: 'blacklist', approval });
  };
  const confirmPermanent = (reason: string) => {
    if (!permanent) return;
    const { kind, approval } = permanent;
    setPermanent(null);
    if (!isOnlineNow) {
      void queueAction('update', 'approval', approval.id, {
        driverId: approval.driverId,
        kind,
        reason,
      });
      toast.info('Sem conexao: decisao permanente guardada e sera enviada com o sinal.');
      return;
    }
    if (kind === 'whitelist')
      whitelistMutation.mutate({ approvalId: approval.id, driverId: approval.driverId });
    else blacklistMutation.mutate({ approvalId: approval.id, driverId: approval.driverId, reason });
  };

  // UX-133 / UX-132: `j`/`k` andam o foco (que vive em `?item=`), `a`/`x` decidem
  // o item em foco. Ignorado com modificador, dentro de campo de texto e com o
  // dialogo de decisao permanente aberto.
  useEffect(() => {
    if (aba !== 'pending') return;
    const aoTeclar = (evento: KeyboardEvent) => {
      const acao = decidirAtalhoFila({
        tecla: evento.key,
        alvo: evento.target,
        ctrlKey: evento.ctrlKey,
        metaKey: evento.metaKey,
        altKey: evento.altKey,
      });
      if (!acao) return;
      evento.preventDefault();
      if (acao === 'proximo' || acao === 'anterior') {
        const proximo = vizinhoNaFila(
          pendingApprovals,
          itemFoco,
          acao === 'proximo' ? 1 : -1,
        );
        if (proximo) setItemFoco(proximo);
        return;
      }
      if (isProcessing || permanent) return;
      const alvo = pendingApprovals.find((a) => a.id === itemFoco);
      if (!alvo) return;
      if (acao === 'aprovar') handleApprove(alvo);
      else handleReject(alvo);
    };
    // Preso a fila: a tecla so chega quando o foco esta dentro dela (os botoes
    // de cada card ja sao focaveis por Tab, e o proprio container aceita foco
    // programatico por `tabIndex={-1}`).
    const fila = filaRef.current;
    if (!fila) return;
    fila.addEventListener('keydown', aoTeclar);
    return () => fila.removeEventListener('keydown', aoTeclar);
  }, [aba, itemFoco, pendingApprovals, isProcessing, permanent, setItemFoco, handleApprove, handleReject]);
  // Guarda a fila para leitura offline.
  useEffect(() => {
    if (pendingApprovals.length > 0) {
      void cacheData(pendingApprovals.map((a) => ({ id: a.id, data: a })));
    }
  }, [pendingApprovals, cacheData]);

  useEffect(() => {
    if (!isOnlineNow && pendingApprovals.length === 0) {
      void getCachedData().then(setCachedApprovals);
    }
  }, [isOnlineNow, pendingApprovals.length, getCachedData]);

  // Ao voltar o sinal (ou ao abrir a pagina), drena as decisoes guardadas.
  const drenarFila = () =>
    OfflineSyncManager.getInstance().syncPendingActions(
        async (action) => {
          if (action.entityType !== 'approval') return false;
          const payload = action.payload as {
            driverId?: string;
            riskScore?: number;
            notes?: string;
            kind?: 'whitelist' | 'blacklist';
            reason?: string;
          };
          if (!payload.driverId) return false;
          try {
            if (action.type === 'approve') {
              await approveMutation.mutateAsync({
                approvalId: action.entityId,
                driverId: payload.driverId,
                notes: payload.notes,
              });
              onApprovalSuccess((payload.riskScore ?? 0) / 10);
            } else if (action.type === 'reject') {
              await rejectMutation.mutateAsync({
                approvalId: action.entityId,
                driverId: payload.driverId,
                notes: payload.notes,
              });
              onRejectionSuccess((payload.riskScore ?? 0) / 10);
            } else if (action.type === 'update' && payload.kind === 'whitelist') {
              await whitelistMutation.mutateAsync({
                approvalId: action.entityId,
                driverId: payload.driverId,
              });
            } else if (action.type === 'update' && payload.kind === 'blacklist') {
              await blacklistMutation.mutateAsync({
                approvalId: action.entityId,
                driverId: payload.driverId,
                reason: payload.reason,
              });
            } else {
              return false;
            }
            return true;
          } catch {
            return false;
          }
        },
        (count) => {
          if (count > 0) {
            toast.success(`${count} decisao(oes) guardada(s) enviada(s) com sucesso.`);
            void refetch();
          }
        },
      );
  // Os objetos de mutation trocam de identidade a cada render: o ref guarda a
  // versao atual e o listener e registrado uma vez so.
  const drenarFilaRef = useRef(drenarFila);
  useEffect(() => {
    drenarFilaRef.current = drenarFila;
  });

  useEffect(() => {
    const drenar = () => void drenarFilaRef.current();
    drenar();
    window.addEventListener('online', drenar);
    // Background Sync do service worker acorda a aba por este evento (item 80).
    window.addEventListener(SYNC_PENDING_ACTIONS_EVENT, drenar);
    return () => {
      window.removeEventListener('online', drenar);
      window.removeEventListener(SYNC_PENDING_ACTIONS_EVENT, drenar);
    };
  }, []);

  const statsCards = [
    {
      icon: Clock,
      tone: 'warning',
      value: stats?.pending || totalPending,
      label: 'Pend.',
      fullLabel: 'Pendentes',
    },
    {
      icon: CheckCircle2,
      tone: 'success',
      value: stats?.approvedToday || 0,
      label: 'Aprov.',
      fullLabel: 'Aprovados hoje',
    },
    {
      icon: XCircle,
      tone: 'destructive',
      value: stats?.rejectedToday || 0,
      label: 'Rej.',
      fullLabel: 'Rejeitados hoje',
    },
    {
      icon: TrendingUp,
      tone: 'accent',
      value: stats?.avgRiskScore ? stats.avgRiskScore.toFixed(1) : '--',
      label: 'Score',
      fullLabel: 'Score médio',
    },
  ];

  return (
    <PullToRefresh onRefresh={handleRefresh} className="h-full">
      <motion.div
        className="h-full flex flex-col gap-4 sm:gap-6 p-4 sm:p-6"
        initial="hidden"
        animate="visible"
        variants={containerVariants}
      >
        {/* Header */}
        <motion.div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
          variants={itemVariants}
        >
          <div className="flex items-center gap-3 sm:gap-4">
            <motion.div
              className="relative flex-shrink-0"
              whileHover={{ scale: 1.05, rotate: 5 }}
              transition={{ type: 'spring', stiffness: 400 }}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-warning to-warning/50 rounded-xl sm:rounded-2xl blur-xl opacity-50" />
              <div className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-warning/20 via-accent/20 to-info/20 flex items-center justify-center border border-warning/20 shadow-lg shadow-warning/10">
                <Shield aria-hidden="true" className="w-5 h-5 sm:w-6 sm:h-6 text-warning" />
              </div>
            </motion.div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-foreground via-foreground to-muted-foreground bg-clip-text text-transparent truncate">
                Fila de Aprovação
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-1.5 sm:gap-2">
                <Zap aria-hidden="true" className="w-3 h-3 text-warning flex-shrink-0" />
                <span className="truncate">Motoristas aguardando aprovação</span>
              </p>
            </div>
          </div>
          {/* Etapa 170: placar das conquistas. O contexto era montado no App e
              alimentado em handleApprove/handleReject, mas nenhuma tela exibia
              pontos nem progresso — o placar liga o sistema que ja funcionava. */}
          <AchievementPoints className="text-xs sm:text-sm whitespace-nowrap" />
          {(!isOnlineNow || pendingSyncCount > 0) && (
            <Badge variant="outline" className="gap-1 text-xs whitespace-nowrap">
              <WifiOff aria-hidden="true" className="w-3 h-3" />
              {!isOnlineNow
                ? pendingSyncCount > 0
                  ? `${pendingSyncCount} guardada(s) - sem conexao`
                  : 'Sem conexao - modo offline'
                : `${pendingSyncCount} aguardando envio`}
            </Badge>
          )}
          <div className="sm:hidden">
            <DataRefreshIndicator
              lastUpdated={lastUpdated}
              isRefreshing={isFetching}
              onRefresh={handleRefresh}
              variant="minimal"
            />
          </div>
          <motion.div
            className="hidden sm:block"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Button
              variant="outline"
              onClick={() => refetch()}
              disabled={isFetching}
              className="bg-background/50 backdrop-blur-sm border-border/50 hover:bg-secondary/50 hover:border-primary/30"
            >
              <RefreshCw aria-hidden="true" className={cn('w-4 h-4 mr-2', isFetching && 'animate-spin')} />
              Atualizar
            </Button>
          </motion.div>
        </motion.div>

        {/* Stats */}
        <motion.div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4" variants={containerVariants}>
          {statsCards.map((stat, index) => {
            const tone = STAT_TONES[stat.tone] ?? STAT_TONES.warning;
            return (
              <motion.div
                key={stat.fullLabel}
                variants={itemVariants}
                whileHover={{ scale: 1.03, y: -2 }}
                transition={{ type: 'spring', stiffness: 400 }}
              >
                <Card variant="glass" hover="lift" className="overflow-hidden">
                  <div className={cn('h-0.5 sm:h-1 bg-gradient-to-r', tone.gradient)} />
                  <CardContent className="p-2 sm:p-4">
                    <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-3">
                      <div
                        className={cn(
                          'p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl border',
                          tone.background,
                          tone.border,
                        )}
                      >
                        <stat.icon className={cn('w-4 h-4 sm:w-5 sm:h-5', tone.text)} />
                      </div>
                      <div className="text-center sm:text-left">
                        <motion.p
                          className={cn('text-lg sm:text-2xl font-bold', tone.text)}
                          initial={{ opacity: 0, scale: 0.5 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.2 + index * 0.1 }}
                        >
                          {stat.value}
                        </motion.p>
                        <p className="text-xs sm:text-xs text-muted-foreground truncate">
                          <span className="sm:hidden">{stat.label}</span>
                          <span className="hidden sm:inline">{stat.fullLabel}</span>
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Tabs */}
        <motion.div variants={itemVariants} className="flex-1 flex flex-col">
          <Tabs value={aba} onValueChange={setAba} className="flex-1 flex flex-col">
            <TabsList className="bg-background/80 backdrop-blur-sm border border-border/50 p-1 w-fit">
              <TabsTrigger
                value="pending"
                className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/80 data-[state=active]:text-primary-foreground"
              >
                <Clock aria-hidden="true" className="w-4 h-4" />
                Pendentes
                {totalPending > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs px-1.5">
                    {totalPending}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="history"
                className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/80 data-[state=active]:text-primary-foreground"
              >
                <History aria-hidden="true" className="w-4 h-4" />
                Histórico
              </TabsTrigger>
            </TabsList>

            <div className="mt-3">
              <Button variant="outline" size="sm" asChild>
                <Link to="/aprovacoes-de-corrida">Aprovações de corrida (acima do teto ou fora da Grande SP)</Link>
              </Button>
            </div>

            <TabsContent value="pending" className="flex-1 space-y-4 mt-4">
              <Card variant="glass" className="overflow-hidden">
                <div className="h-1 bg-gradient-to-r from-warning via-warning/70 to-warning/30" />
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-warning/20 border border-warning/30">
                      <AlertTriangle aria-hidden="true" className="w-4 h-4 text-warning" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-1">Sobre o Score de Risco</h3>
                      <p className="text-sm text-muted-foreground">
                        Motoristas com score acima de 5.0 ou na primeira entrega são automaticamente
                        encaminhados para aprovação manual. Use{' '}
                        <strong className="text-success">Whitelist</strong> para confiar
                        permanentemente ou <strong className="text-destructive">Blacklist</strong>{' '}
                        para bloquear permanentemente.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {isLoading ? (
                <div className="flex-1 flex items-center justify-center py-12">
                  <motion.div
                    className="text-center"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <div className="relative inline-block">
                      <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary/50 rounded-full blur-xl opacity-50 animate-pulse" />
                      <Loader2 aria-hidden="true" className="w-12 h-12 text-primary animate-spin relative" />
                    </div>
                    <p className="text-muted-foreground mt-4">Carregando aprovações...</p>
                  </motion.div>
                </div>
              ) : error ? (
                <motion.div
                  className="flex-1 flex items-center justify-center"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <Card variant="glass" className="p-8 text-center border-destructive/30">
                    <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto mb-4 border border-destructive/20">
                      <XCircle aria-hidden="true" className="w-8 h-8 text-destructive" />
                    </div>
                    <p className="text-muted-foreground">Erro ao carregar aprovações pendentes</p>
                  </Card>
                </motion.div>
              ) : pendingApprovals.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 aria-hidden="true" className="w-6 h-6 text-success" />}
                  title="Nenhuma aprovação pendente"
                  description="Todas as aprovações foram processadas!"
                  className="flex-1"
                />
              ) : (
                <motion.div
                  ref={filaRef}
                  tabIndex={-1}
                  aria-label="Fila de aprovações pendentes. Com o foco aqui: A aprova, X reprova, J e K andam na fila."
                  className="space-y-4 overflow-y-auto outline-none"
                  variants={containerVariants}
                  initial="hidden"
                  animate="visible"
                >
                  <AnimatePresence mode="popLayout">
                    {pendingApprovals.map((approval) => (
                      <motion.div
                        key={approval.id}
                        data-highlight-id={approval.id}
                        variants={itemVariants}
                        layout
                        exit={{ opacity: 0, x: -50, transition: { duration: 0.3 } }}
                        onFocusCapture={() => {
                          if (itemFoco !== approval.id) setItemFoco(approval.id);
                        }}
                      >
                        {isMobile ? (
                          <SwipeableApprovalCard
                            approval={approval}
                            onApprove={handleApprove}
                            onReject={handleReject}
                            onWhitelist={handleWhitelist}
                            onBlacklist={handleBlacklist}
                            isProcessing={isProcessing}
                          />
                        ) : (
                          <ApprovalCard
                            approval={approval}
                            onApprove={handleApprove}
                            onReject={handleReject}
                            onWhitelist={handleWhitelist}
                            onBlacklist={handleBlacklist}
                            isProcessing={isProcessing}
                            selecionado={itemFoco === approval.id}
                          />
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={paginaExibida <= 1 || isFetching}
                      >
                        <ChevronLeft aria-hidden="true" className="w-4 h-4 mr-1" />
                        Anterior
                      </Button>
                      <span className="text-xs text-muted-foreground">
                        Página {paginaExibida} de {totalPages} · {totalPending} pendente
                        {totalPending === 1 ? '' : 's'}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        disabled={paginaExibida >= totalPages || isFetching}
                      >
                        Próxima
                        <ChevronRight aria-hidden="true" className="w-4 h-4 ml-1" />
                      </Button>
                    </div>
                  )}
                </motion.div>
              )}
            </TabsContent>

            <TabsContent value="history" className="flex-1 space-y-4 mt-4 overflow-y-auto">
              {historyLoading ? (
                <div className="flex-1 flex items-center justify-center py-12">
                  <motion.div
                    className="text-center"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <Loader2 aria-hidden="true" className="w-12 h-12 text-primary animate-spin mx-auto" />
                    <p className="text-muted-foreground mt-4">Carregando histórico...</p>
                  </motion.div>
                </div>
              ) : historyError ? (
                <DataErrorBanner
                  message="Não foi possível carregar o histórico de aprovações."
                  onRetry={() => refetchHistory()}
                />
              ) : historyApprovals.length === 0 ? (
                <EmptyState
                  icon={<History aria-hidden="true" className="w-6 h-6" />}
                  title="Nenhum histórico"
                  description="As aprovações processadas aparecerão aqui."
                  className="flex-1"
                />
              ) : (
                <motion.div
                  className="space-y-3"
                  variants={containerVariants}
                  initial="hidden"
                  animate="visible"
                >
                  <AnimatePresence>
                    {historyApprovals.map((approval) => (
                      <motion.div key={approval.id} variants={itemVariants}>
                        <HistoryCard approval={approval} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </TabsContent>
          </Tabs>
        </motion.div>
      </motion.div>

      <PermanentDecisionDialog
        decision={
          permanent
            ? { kind: permanent.kind, driverName: permanent.approval.driver?.name ?? 'Motorista' }
            : null
        }
        isProcessing={
          permanent?.kind === 'blacklist'
            ? blacklistMutation.isPending
            : whitelistMutation.isPending
        }
        onCancel={() => setPermanent(null)}
        onConfirm={confirmPermanent}
      />
    </PullToRefresh>
  );
}
