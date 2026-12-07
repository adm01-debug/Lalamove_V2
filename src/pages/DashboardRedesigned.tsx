import { 
  Package, 
  Truck, 
  CheckCircle2, 
  Shield, 
  Bell, 
  Clock,
  TrendingUp,
  Users,
  AlertTriangle,
  Zap
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { UAPIStatusCards } from '@/components/dashboard/UAPIStatusCards';
import { PullToRefresh } from '@/components/ui/pull-to-refresh';
import { LiveRegion } from '@/components/ui/accessible-card';
import { DataErrorBanner } from '@/components/ui/data-error-banner';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { CardBoundary } from '@/components/dashboard/CardBoundary';

import { useDashboardStats } from '@/hooks/useDashboardStats';
import { useRecentOrders } from '@/hooks/useRecentOrders';
import { usePendingApprovals, useApprovalActions } from '@/hooks/usePendingApprovals';
import { useActiveAlerts, useAlertActions } from '@/hooks/useActiveAlerts';
import { useAuth } from '@/hooks/useAuth';
import { useIsMobile } from '@/hooks/use-mobile';
import { useAnnounce } from '@/hooks/useAccessibility';
import { DriverApproval, Alert, DashboardStats } from '@/types';
import { motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import type { ComponentType, ComponentProps } from 'react';

// Etapa 300: o dashboard e a primeira tela de quem entra. Os blocos pesados
// (recharts, framer-motion, mapa, chatbot) vao para chunks proprios e descem
// depois do primeiro paint — antes vinham no grafo estatico do entry e
// inflavam o JS inicial.
const AlertActionCard = lazyWithRetry(
  () => import('@/components/dashboard/AlertActionCard').then((m) => ({ default: m.AlertActionCard as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/dashboard/AlertActionCard'))['AlertActionCard']>>;
const MetricCard = lazyWithRetry(
  () => import('@/components/dashboard/MetricCard').then((m) => ({ default: m.MetricCard as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/dashboard/MetricCard'))['MetricCard']>>;
const LiveMapPlaceholder = lazyWithRetry(
  () => import('@/components/dashboard/LiveMapPlaceholder').then((m) => ({ default: m.LiveMapPlaceholder as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/dashboard/LiveMapPlaceholder'))['LiveMapPlaceholder']>>;
const OrdersTable = lazyWithRetry(
  () => import('@/components/dashboard/OrdersTable').then((m) => ({ default: m.OrdersTable as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/dashboard/OrdersTable'))['OrdersTable']>>;
const ApprovalQueue = lazyWithRetry(
  () => import('@/components/dashboard/ApprovalQueue').then((m) => ({ default: m.ApprovalQueue as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/dashboard/ApprovalQueue'))['ApprovalQueue']>>;
const AlertsPanel = lazyWithRetry(
  () => import('@/components/dashboard/AlertsPanel').then((m) => ({ default: m.AlertsPanel as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/dashboard/AlertsPanel'))['AlertsPanel']>>;
const AIRouteChatbot = lazyWithRetry(
  () => import('@/components/dashboard/AIRouteChatbot').then((m) => ({ default: m.AIRouteChatbot as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/dashboard/AIRouteChatbot'))['AIRouteChatbot']>>;
const ActivityTimeline = lazyWithRetry(
  () => import('@/components/ui/activity-timeline').then((m) => ({ default: m.ActivityTimeline as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/ui/activity-timeline'))['ActivityTimeline']>>;
const PredictionCard = lazyWithRetry(
  () => import('@/components/ui/prediction-card').then((m) => ({ default: m.PredictionCard as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/ui/prediction-card'))['PredictionCard']>>;
const PredictiveAlerts = lazyWithRetry(
  () => import('@/components/alerts/PredictiveAlerts').then((m) => ({ default: m.PredictiveAlerts as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/alerts/PredictiveAlerts'))['PredictiveAlerts']>>;
const DashboardHeroSection = lazyWithRetry(
  () => import('@/components/dashboard/DashboardHeroSection').then((m) => ({ default: m.DashboardHeroSection as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/dashboard/DashboardHeroSection'))['DashboardHeroSection']>>;
const WelcomeBanner = lazyWithRetry(
  () => import('@/components/dashboard/DashboardHeroSection').then((m) => ({ default: m.WelcomeBanner as ComponentType<unknown> })),
) as unknown as ComponentType<ComponentProps<(typeof import('@/components/dashboard/DashboardHeroSection'))['WelcomeBanner']>>;


// Use displayStats after loading guard
const defaultStats = {
  totalOrders: 0, activeDeliveries: 0, completedToday: 0,
  pendingApprovals: 0, alertsCount: 0, avgDeliveryTime: 0,
  onTimeRate: 0, activeDrivers: 0,
};

// Nomes legíveis dos KPIs de useDashboardStats para o aviso de falha parcial.
const KPI_LABELS: Record<string, string> = {
  totalOrders: 'pedidos totais',
  activeDeliveries: 'entregas ativas',
  completedToday: 'concluídos hoje',
  pendingApprovals: 'aprovações pendentes',
  alertsCount: 'alertas',
  activeDrivers: 'motoristas ativos',
  deliveryTimes: 'tempos de entrega',
};

export function DashboardRedesigned() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const { announce } = useAnnounce();
  const [liveMessage, setLiveMessage] = useState('');
  // Relogio estavel por render: `Date.now()` direto no useMemo e impuro (a sparkline
  // recalculava a janela a cada re-render sem o dado mudar).
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  
  const { data: stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } = useDashboardStats();
  const { data: ordersData, isLoading: ordersLoading, isError: ordersError, refetch: refetchOrders } = useRecentOrders();
  // Etapa 222: a fila passou a ser paginada; o dashboard mostra so a primeira
  // pagina (lista e linha do tempo de atividades).
  const { data: approvalsPage, isLoading: approvalsLoading, isError: approvalsError, refetch: refetchApprovals } = usePendingApprovals();
  // Etapa 222: o cartao "Pend." do hero usa o total real do banco, nao o tamanho da pagina.
  const displayStats = useMemo(
    () => {
      const base = stats ?? defaultStats;
      return approvalsPage ? { ...base, pendingApprovals: approvalsPage.totalCount } : base;
    },
    [stats, approvalsPage],
  );
  const approvals = useMemo(() => approvalsPage?.approvals ?? [], [approvalsPage]);
  const { data: alerts, isLoading: alertsLoading, isError: alertsError, refetch: refetchAlerts } = useActiveAlerts();
  
  const { approveMutation, rejectMutation } = useApprovalActions();
  const { dismissMutation } = useAlertActions();

  const isLoading = statsLoading || ordersLoading || approvalsLoading || alertsLoading;

  // Uma das 7 queries pode falhar sem derrubar as outras: o toast diz qual KPI ficou de fora.
  const kpisComFalha = (stats?.errors ?? []).map((e) => KPI_LABELS[e.name] ?? e.name);
  const kpisComFalhaChave = kpisComFalha.join(', ');
  useEffect(() => {
    if (statsError) {
      toast.error('Não foi possível carregar as métricas do dashboard');
    } else if (kpisComFalhaChave) {
      toast.error(`Métricas indisponíveis: ${kpisComFalhaChave}`);
    }
  }, [statsError, kpisComFalhaChave]);

  // Compute sparklines from real order data
  const ordersSparkline = useMemo(() => {
    const orders = ordersData?.orders ?? [];
    if (orders.length === 0) return [0, 0, 0, 0, 0];
    const now = nowTick;
    return [4, 3, 2, 1, 0].map(hoursAgo => {
      const from = now - (hoursAgo + 1) * 3600000;
      const to = now - hoursAgo * 3600000;
      return orders.filter(o => {
        const t = new Date(o.createdAt).getTime();
        return t >= from && t < to;
      }).length;
    });
  }, [ordersData, nowTick]);

  const completionSparkline = useMemo(() => {
    const orders = ordersData?.orders ?? [];
    if (orders.length === 0) return [0, 0, 0, 0, 0];
    const now = nowTick;
    return [4, 3, 2, 1, 0].map(hoursAgo => {
      const from = now - (hoursAgo + 1) * 3600000;
      const to = now - hoursAgo * 3600000;
      return orders.filter(o => {
        const t = new Date(o.createdAt).getTime();
        return t >= from && t < to && o.status === 'COMPLETED';
      }).length;
    });
  }, [ordersData, nowTick]);

  // Compute dynamic counts from real data
  const highRiskDriversCount = useMemo(() => {
    // Count drivers with HIGH/CRITICAL risk from approval queue
    return approvals.filter(a => a.riskScore >= 70).length;
  }, [approvals]);

  const nearSLACount = useMemo(() => {
    // Orders that are active and close to estimated delivery
    const activeOrders = ordersData?.orders?.filter(o => 
      ['ON_GOING', 'PICKED_UP'].includes(o.status) && o.estimatedDelivery
    ) ?? [];
    const now = nowTick;
    return activeOrders.filter(o => {
      const eta = new Date(o.estimatedDelivery!).getTime();
      const remaining = eta - now;
      return remaining > 0 && remaining < 30 * 60 * 1000; // within 30 min
    }).length;
  }, [ordersData, nowTick]);

  // Dynamic prediction based on current data
  const s = stats ?? defaultStats;
  const predictionText = useMemo(() => {
    const hour = new Date().getHours();
    const nextHours = `${hour}h-${hour + 2}h`;
    const estimatedOrders = Math.max(Math.round(s.totalOrders / 12), s.activeDeliveries + 5);
    return `Com base no histórico, esperamos ~${estimatedOrders} pedidos nas próximas 2 horas (${nextHours}).`;
  }, [s.totalOrders, s.activeDeliveries]);

  const predictionConfidence = useMemo(() => {
    return s.totalOrders > 50 ? 85 : s.totalOrders > 10 ? 65 : 40;
  }, [s.totalOrders]);

  const predictionRecommendation = useMemo(() => {
    if (s.activeDeliveries > s.activeDrivers * 2) {
      return `Demanda alta! Considere ativar mais ${Math.ceil(s.activeDeliveries / 3)} motoristas.`;
    }
    if (s.pendingApprovals > 3) {
      return `${s.pendingApprovals} aprovações pendentes requerem atenção imediata.`;
    }
    return 'Operação estável. Monitore o dashboard para mudanças.';
  }, [s]);
  
  // Build recent events from real data
  const recentEvents = useMemo(() => {
    const events: Array<{
      id: string;
      time: Date;
      type: 'delivery' | 'alert' | 'approval';
      title: string;
      description: string;
    }> = [];

    // Add recent orders as delivery events
    const recentOrdersList = ordersData?.orders?.slice(0, 2) ?? [];
    recentOrdersList.forEach((order) => {
      events.push({
        id: `order-${order.id}`,
        time: new Date(order.updatedAt || order.createdAt),
        type: 'delivery',
        title: `Pedido ${order.lalamoveId} — ${order.status}`,
        description: order.customerName || 'Cliente',
      });
    });

    // Add pending approvals
    const recentApprovals = approvals.slice(0, 1);
    recentApprovals.forEach((a) => {
      events.push({
        id: `approval-${a.id}`,
        time: new Date(a.requestedAt),
        type: 'approval',
        title: 'Nova aprovação pendente',
        description: a.driver?.name || 'Motorista',
      });
    });

    // Add recent alerts
    const recentAlerts = (alerts ?? []).filter(a => !a.isRead).slice(0, 1);
    recentAlerts.forEach((a) => {
      events.push({
        id: `alert-${a.id}`,
        time: new Date(a.createdAt),
        type: 'alert',
        title: a.title,
        description: a.message,
      });
    });

    return events.sort((a, b) => b.time.getTime() - a.time.getTime()).slice(0, 5);
  }, [ordersData, approvals, alerts]);

  // Pull to refresh handler
  const handleRefresh = useCallback(async () => {
    await Promise.all([
      refetchStats(),
      refetchOrders(),
      refetchApprovals(),
      refetchAlerts()
    ]);
    setLiveMessage('Dashboard atualizado com sucesso');
    announce('Dashboard atualizado');
  }, [refetchStats, refetchOrders, refetchApprovals, refetchAlerts, announce]);

  const handleApprove = useCallback((approval: DriverApproval) => {
    approveMutation.mutate({ approvalId: approval.id, driverId: approval.driverId });
  }, [approveMutation]);

  const handleReject = useCallback((approval: DriverApproval) => {
    rejectMutation.mutate({ approvalId: approval.id, driverId: approval.driverId });
  }, [rejectMutation]);

  const handleDismissAlert = useCallback((alert: Alert) => {
    dismissMutation.mutate(alert.id);
  }, [dismissMutation]);

  // Mapa de erros por métrica (item 61): quando uma das 7 queries falha (ex.: RLS negada),
  // o KPI correspondente mostra "—" em vez de "0".
  const metricError = useMemo(() => {
    const map: Record<string, boolean> = {};
    (stats?.errors ?? []).forEach(e => { map[e.name] = true; });
    return map;
  }, [stats]);

  const kpi = useCallback((field: keyof DashboardStats, value: number | string): string | number =>
    metricError[field] ? '—' : value, [metricError]);

  // Etapa 103: os cartoes viram dados para o boundary poder ser por cartao.
  const metricasPrincipais: ComponentProps<typeof MetricCard>[] = [
    {
      value: kpi('totalOrders', displayStats.totalOrders),
      label: 'Total Pedidos',
      icon: Package,
      sparkline: ordersSparkline,
      variant: 'primary',
      size: 'default',
    },
    {
      value: kpi('activeDeliveries', displayStats.activeDeliveries),
      label: 'Ativas',
      icon: Truck,
      variant: 'warning',
      live: true,
    },
    {
      value: kpi('completedToday', displayStats.completedToday),
      label: 'Concluídas',
      icon: CheckCircle2,
      sparkline: completionSparkline,
      comparison: metricError['onTimeRate'] ? undefined : `${displayStats.onTimeRate}% no prazo`,
      variant: 'success',
    },
    {
      value: kpi('pendingApprovals', displayStats.pendingApprovals),
      label: 'Pendentes',
      icon: Shield,
      variant: displayStats.pendingApprovals > 0 ? 'warning' : 'default',
      onClick: () => navigate('/approvals'),
    },
  ];

  const metricasSecundarias: ComponentProps<typeof MetricCard>[] = [
    {
      value: kpi('alertsCount', displayStats.alertsCount),
      label: 'Alertas',
      icon: Bell,
      variant: displayStats.alertsCount > 0 ? 'destructive' : 'default',
      onClick: () => navigate('/alerts'),
    },
    {
      value: kpi('avgDeliveryTime', `${displayStats.avgDeliveryTime}min`),
      label: 'Tempo Médio',
      icon: Clock,
    },
    {
      value: kpi('onTimeRate', `${displayStats.onTimeRate}%`),
      label: 'No Prazo',
      icon: TrendingUp,
      variant: 'success',
    },
    {
      value: kpi('activeDrivers', displayStats.activeDrivers),
      label: 'Motoristas',
      icon: Users,
      variant: 'primary',
      onClick: () => navigate('/drivers'),
    },
  ];

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  // Cada consulta pode falhar sozinha: o aviso diz quais areas ficaram sem
  // dado e oferece uma nova tentativa, em vez de mostrar cartao vazio.
  const areasComFalha = [
    { nome: 'pedidos recentes', falhou: ordersError, retry: () => { void refetchOrders(); } },
    { nome: 'aprovações pendentes', falhou: approvalsError, retry: () => { void refetchApprovals(); } },
    { nome: 'alertas ativos', falhou: alertsError, retry: () => { void refetchAlerts(); } },
  ].filter((area) => area.falhou);

  const dashboardContent = (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      {/* Live region for screen reader announcements */}
      <LiveRegion>{liveMessage}</LiveRegion>

      {areasComFalha.length > 0 && (
        <DataErrorBanner
          message={`Não foi possível carregar: ${areasComFalha.map((area) => area.nome).join(', ')}.`}
          details="Os cartões dessas áreas podem aparecer vazios até a leitura voltar."
          onRetry={() => areasComFalha.forEach((area) => area.retry())}
        />
      )}
      
      {/* Etapa 103: cada painel tem Suspense e ErrorBoundary proprios */}
      <CardBoundary name="boas-vindas" height="h-32">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <WelcomeBanner userName={user?.email} />
        </motion.div>
      </CardBoundary>

      <CardBoundary name="carteira UAPI" height="h-32">
        <UAPIStatusCards />
      </CardBoundary>

      <CardBoundary name="indicadores do dia" height="h-40">
        <DashboardHeroSection stats={displayStats} ordersByDay={stats?.ordersByDay} />
      </CardBoundary>

      {/* HERO SECTION - Critical Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-4">
        <CardBoundary name="atenção necessária" height="h-40">
        <AlertActionCard
          severity="critical"
          icon={AlertTriangle}
          title="Atenção Necessária"
          cardId="critical-attention"
          items={[
            {
              text: `${displayStats.pendingApprovals} aprovações pendentes`,
              count: displayStats.pendingApprovals,
              action: "Revisar",
              onClick: () => navigate('/approvals')
            },
            {
              text: "Motoristas alto risco",
              count: highRiskDriversCount,
              action: "Ver",
              onClick: () => navigate('/drivers')
            }
          ]}
          primaryAction={() => navigate('/approvals')}
          primaryLabel="Revisar Agora"
        />
        </CardBoundary>

        <CardBoundary name="ação rápida" height="h-40">
        <AlertActionCard
          severity="warning"
          icon={Zap}
          title="Ação Rápida"
          cardId="quick-action"
          items={[
            {
              text: "Pedidos próximos ao SLA",
              count: nearSLACount,
              action: "Ver",
              onClick: () => navigate('/orders')
            },
            {
              text: "Alertas ativos",
              count: displayStats.alertsCount,
              action: "Ver",
              onClick: () => navigate('/alerts')
            }
          ]}
          primaryAction={() => navigate('/live-map')}
          primaryLabel="Ver Mapa"
        />
        </CardBoundary>
      </div>

      {/* Main Metrics with Sparklines */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {metricasPrincipais.map((cartao) => (
          <CardBoundary key={cartao.label} name={String(cartao.label)} height="h-32">
            <MetricCard {...cartao} />
          </CardBoundary>
        ))}
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {metricasSecundarias.map((cartao) => (
          <CardBoundary key={cartao.label} name={String(cartao.label)} height="h-32">
            <MetricCard {...cartao} />
          </CardBoundary>
        ))}
      </div>

      {/* Prediction Card - dynamic based on current stats */}
      <CardBoundary name="previsão" height="h-32">
        <PredictionCard
          prediction={predictionText}
          confidence={predictionConfidence}
          trend={displayStats.activeDeliveries > 5 ? "up" : "stable"}
          impact={displayStats.activeDeliveries > 10 ? "high" : "medium"}
          timeframe="Próximas 2 horas"
          recommendation={predictionRecommendation}
        />
      </CardBoundary>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 md:gap-6">
        {/* Left Column - Map (HERO SIZE) */}
        <div className="xl:col-span-2 space-y-4 md:space-y-6">
          <CardBoundary name="mapa ao vivo" height="h-[300px]">
            <LiveMapPlaceholder
              className="h-[300px] sm:h-[400px] lg:h-[500px] xl:h-[600px]"
            />
          </CardBoundary>
          <CardBoundary name="pedidos recentes" height="h-[300px]">
            <OrdersTable orders={ordersData?.orders ?? []} />
          </CardBoundary>
        </div>

        {/* Right Column - Activity & Approvals */}
        <div className="space-y-4 md:space-y-6">
          {/* Predictive Alerts - AI-powered */}
          <CardBoundary name="alertas preditivos" height="h-40">
            <PredictiveAlerts maxItems={3} />
          </CardBoundary>
          
          {/* Activity Timeline */}
          <CardBoundary name="atividade recente" height="h-64">
            <div className="glass-card rounded-xl p-4 md:p-6">
              <h3 className="text-base md:text-lg font-semibold text-foreground mb-3 md:mb-4">
                Atividade Recente
              </h3>
              <ActivityTimeline events={recentEvents} maxItems={5} />
            </div>
          </CardBoundary>
          
          <CardBoundary name="fila de aprovações" height="h-64">
            <ApprovalQueue
              approvals={approvals}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          </CardBoundary>
          
          <CardBoundary name="alertas ativos" height="h-64">
            <AlertsPanel
              alerts={alerts ?? []}
              onDismiss={handleDismissAlert}
            />
          </CardBoundary>
        </div>
      </div>

      <CardBoundary name="assistente de rotas" height="h-24">
        <AIRouteChatbot />
      </CardBoundary>
    </div>
  );

  // Wrap with pull-to-refresh on mobile
  if (isMobile) {
    return (
      <PullToRefresh 
        onRefresh={handleRefresh}
        className="h-full"
        refreshingText="Atualizando..."
        pullText="Puxe para atualizar"
        releaseText="Solte para atualizar"
      >
        <section aria-label="Dashboard principal">
          {dashboardContent}
        </section>
      </PullToRefresh>
    );
  }

  return (
    <section aria-label="Dashboard principal">
      {dashboardContent}
    </section>
  );
}
