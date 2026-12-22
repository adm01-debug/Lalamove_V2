import { Suspense, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { AchievementsProvider } from "@/hooks/useAchievementsSystem";
import { AppLayout } from "@/components/layout/AppLayout";
import { NavigationHistoryProvider, OverlayStackProvider } from "@/hooks/navegacaoProviders";
import { estaVoltandoNoNavegador } from "@/lib/voltaNavegacao";
import { useNavigationHistory } from "@/hooks/navegacao";
import { DeviceDetector } from "@/components/auth/DeviceDetector";
import { CommandPaletteEnhanced } from "@/components/CommandPaletteEnhanced";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { RouteLoadingGuard } from "@/components/RouteLoadingGuard";
import {
  destinoDeVoltar,
  REDIRECIONAMENTOS,
  ROTAS_INTERNAS,
  ROTAS_PUBLICAS,
  rotaPorPath,
} from "@/routes/route-config";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { OfflineIndicator, InstallPrompt } from "@/components/pwa/OfflineIndicator";
import { KeyboardShortcutsHelp } from "@/components/ui/keyboard-shortcuts-help";
import { HintProvider } from "@/components/ui/contextual-hints";
import { FallbackDeRota, RouteProgressBar } from "@/components/layout/RouteProgressBar";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";

// Lazy loaded pages - Auth
const AuthPage = lazyWithRetry(() => import('./pages/AuthPage').then(m => ({ default: m.AuthPage })));
const ForgotPasswordPage = lazyWithRetry(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazyWithRetry(() => import('./pages/ResetPasswordPage'));
const MFAVerifyPage = lazyWithRetry(() => import('./pages/MFAVerifyPage'));
const MFAEnrollPage = lazyWithRetry(() => import('./pages/MFAEnrollPage'));
const UnauthorizedPage = lazyWithRetry(() => import('./pages/UnauthorizedPage'));

// Lazy loaded pages - Dashboard
const DashboardRedesigned = lazyWithRetry(() => import('./pages/DashboardRedesigned').then(m => ({ default: m.DashboardRedesigned })));

// Lazy loaded pages - Main Features
const OrdersPage = lazyWithRetry(() => import('./pages/OrdersPage').then(m => ({ default: m.OrdersPage })));
const DriversPage = lazyWithRetry(() => import('./pages/DriversPage').then(m => ({ default: m.DriversPage })));
const ApprovalsPage = lazyWithRetry(() => import('./pages/ApprovalsPage').then(m => ({ default: m.ApprovalsPage })));
const IncidentsPage = lazyWithRetry(() => import('./pages/IncidentsPage').then(m => ({ default: m.IncidentsPage })));
const MetricsPage = lazyWithRetry(() => import('./pages/MetricsPage').then(m => ({ default: m.MetricsPage })));
const AlertsPage = lazyWithRetry(() => import('./pages/AlertsPage').then(m => ({ default: m.AlertsPage })));
const LiveMapPage = lazyWithRetry(() => import('./pages/LiveMapPage').then(m => ({ default: m.LiveMapPage })));
const SettingsPage = lazyWithRetry(() => import('./pages/SettingsPage').then(m => ({ default: m.SettingsPage })));
const ReportsPage = lazyWithRetry(() => import('./pages/ReportsPage').then(m => ({ default: m.ReportsPage })));
const AdvancedReportsPage = lazyWithRetry(() => import('./pages/AdvancedReportsPage'));
const HeatmapPage = lazyWithRetry(() => import('./pages/HeatmapPage').then(m => ({ default: m.HeatmapPage })));
const SLADashboardPage = lazyWithRetry(() => import('./pages/SLADashboardPage').then(m => ({ default: m.SLADashboardPage })));
const RiskRulesPage = lazyWithRetry(() => import('./pages/RiskRulesPage').then(m => ({ default: m.RiskRulesPage })));
const WebhooksPage = lazyWithRetry(() => import('./pages/WebhooksPage').then(m => ({ default: m.WebhooksPage })));
const UAPISettingsPage = lazyWithRetry(() => import('./pages/UAPISettingsPage'));
const LalamoveSettingsPage = lazyWithRetry(() => import('./pages/LalamoveSettingsPage'));
const MapsSettingsPage = lazyWithRetry(() => import('./pages/MapsSettingsPage'));
const MessagingSettingsPage = lazyWithRetry(() => import('./pages/MessagingSettingsPage'));
const AlertConfigurationsPage = lazyWithRetry(() => import('./pages/AlertConfigurationsPage').then(m => ({ default: m.AlertConfigurationsPage })));
const NotificationHistoryPage = lazyWithRetry(() => import('./pages/NotificationHistoryPage').then(m => ({ default: m.NotificationHistoryPage })));
const DeliveryMetricsPage = lazyWithRetry(() => import('./pages/DeliveryMetricsPage').then(m => ({ default: m.DeliveryMetricsPage })));
const EvaluationsPage = lazyWithRetry(() => import('./pages/EvaluationsPage').then(m => ({ default: m.EvaluationsPage })));
const UserPreferencesPage = lazyWithRetry(() => import('./pages/UserPreferencesPage'));
const AnalyticsDashboardPage = lazyWithRetry(() => import('./pages/AnalyticsDashboardPage'));
const ProfilePage = lazyWithRetry(() => import('./pages/ProfilePage'));
const ExternalDataPage = lazyWithRetry(() => import('./pages/ExternalDataPage'));
const MapToolsPage = lazyWithRetry(() => import('./pages/MapToolsPage'));
const LalamoveQuotaPage = lazyWithRetry(() => import('./pages/LalamoveQuotaPage'));
const LalamoveOperationsPage = lazyWithRetry(() => import('./pages/LalamoveOperationsPage'));

const ContactsPage = lazyWithRetry(() => import('./pages/ContactsPage'));


// Lazy loaded pages - System
const SystemHealthPage = lazyWithRetry(() => import('./pages/SystemHealthPage').then(m => ({ default: m.SystemHealthPage })));
const JobQueuePage = lazyWithRetry(() => import('./pages/JobQueuePage'));
const CacheMonitoringPage = lazyWithRetry(() => import('./pages/CacheMonitoringPage').then(m => ({ default: m.CacheMonitoringPage })));
const PerformanceDashboardPage = lazyWithRetry(() => import('./pages/PerformanceDashboardPage').then(m => ({ default: m.PerformanceDashboardPage })));
const ErrorMonitoringPage = lazyWithRetry(() => import('./pages/ErrorMonitoringPage'));
const AdminTelemetriaPage = lazyWithRetry(() => import('./pages/AdminTelemetriaPage'));
const SLODashboardPage = lazyWithRetry(() => import('./pages/SLODashboardPage'));

// Lazy loaded pages - Security
const RolesPage = lazyWithRetry(() => import('./pages/RolesPage'));
const PermissionsPage = lazyWithRetry(() => import('./pages/PermissionsPage'));
const IPWhitelistPage = lazyWithRetry(() => import('./pages/IPWhitelistPage'));
const RateLimitDashboardPage = lazyWithRetry(() => import('./pages/RateLimitDashboardPage'));
const SecurityDashboardPage = lazyWithRetry(() => import('./pages/SecurityDashboardPage'));
const GeoBlockingPage = lazyWithRetry(() => import('./pages/GeoBlockingPage').then(m => ({ default: m.GeoBlockingPage })));
const PasswordResetApprovalsPage = lazyWithRetry(() => import('./pages/PasswordResetApprovalsPage').then(m => ({ default: m.PasswordResetApprovalsPage })));

// NotFound (item 58) - lazy + com retry de chunk
const NotFound = lazyWithRetry(() => import("./pages/NotFound"));

// Item 458 (UX-002): as rotas (path, componente e guarda) vivem em
// src/routes/route-config.ts. Este mapa traduz o nome do componente em
// route-config para o chunk lazy correspondente; so NotFound fica de fora
// porque e o catch-all do App.tsx.
const PAGINAS: Record<string, React.ComponentType> = {
  AuthPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  MFAVerifyPage,
  MFAEnrollPage,
  UnauthorizedPage,
  DashboardRedesigned,
  SecurityDashboardPage,
  RolesPage,
  PermissionsPage,
  IPWhitelistPage,
  RateLimitDashboardPage,
  GeoBlockingPage,
  PasswordResetApprovalsPage,
  AdminTelemetriaPage,
  MessagingSettingsPage,
  LalamoveQuotaPage,
  RiskRulesPage,
  WebhooksPage,
  Bitrix24Page,
  UAPISettingsPage,
  LalamoveSettingsPage,
  MapsSettingsPage,
  ExternalDataPage,
  OrdersPage,
  DriversPage,
  ContactsPage,
  LalamoveOperationsPage,
  ApprovalsPage,
  IncidentsPage,
  EvaluationsPage,
  LiveMapPage,
  MapToolsPage,
  HeatmapPage,
  MetricsPage,
  DeliveryMetricsPage,
  SLODashboardPage,
  SLADashboardPage,
  PerformanceDashboardPage,
  ErrorMonitoringPage,
  AlertsPage,
  AlertConfigurationsPage,
  NotificationHistoryPage,
  ReportsPage,
  AdvancedReportsPage,
  AnalyticsDashboardPage,
  ProfilePage,
  UserPreferencesPage,
  SystemHealthPage,
  CacheMonitoringPage,
  JobQueuePage,
  SettingsPage,
};

function paginaDe(nome: string): React.ComponentType {
  const Pagina = PAGINAS[nome];
  if (!Pagina) throw new Error(`Rota sem pagina registrada em PAGINAS: ${nome}`);
  return Pagina;
}

const makeQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: true,
        // Item 609 (UX-033): ao voltar, reaproveita o cache em vez de repetir a busca.
        // Query invalidada (ex.: pedido criado) continua atualizando.
        refetchOnMount: (query) => !estaVoltandoNoNavegador() || query.state.isInvalidated,
        retry: 1,
      },
    },
  });

let browserQueryClient: QueryClient | undefined;
function getQueryClient() {
  if (typeof window === 'undefined') return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
}

// Suspense wrapper component
function SuspenseWrapper({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [anterior] = useNavigationHistory();
  const destino = destinoDeVoltar(pathname, anterior);
  const rotulo = rotaPorPath(destino)?.label ?? (destino === '/' ? 'Início' : destino);
  return (
    // Etapa 175: boundary por rota — um erro numa pagina vira um cartao no
    // lugar do conteudo e o layout (sidebar, menu) continua utilizavel.
    // A `key` remonta o boundary ao navegar, senao o erro gruda na proxima tela.
    // Item 483: o carregamento tem limite de 10 s e oferece Tentar de novo/Voltar.
    <ErrorBoundary
      key={pathname}
      scope={pathname}
      rotuloVoltar={`Voltar para ${rotulo}`}
      aoVoltar={() => navigate(destino)}
    >
      <RouteLoadingGuard>
        <Suspense fallback={<FallbackDeRota pathname={pathname} />}>
          {children}
        </Suspense>
      </RouteLoadingGuard>
    </ErrorBoundary>
  );
}

const AppContent = () => {
  const queryClient = getQueryClient();
  const location = useLocation();
  // Item 482: restaura a rolagem de cada entrada do historico pelo location.key.
  useScrollRestoration();

  const isAuthPage = location.pathname.startsWith('/auth');
  // Item 491: havia duas telas de atalhos (esta e o KeyboardShortcutsModal do
  // AppLayout). O `?` abre o modal, entao o botao flutuante daqui tambem abre ele.
  const [atalhosAbertos, setAtalhosAbertos] = useState(false);

  return (
    // Item 583: `user` respeita "reduzir movimento" do sistema operacional em
    // todo `motion.*` da árvore, sem cada componente checar a mídia.
    <MotionConfig reducedMotion="user">
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AchievementsProvider>
            <TooltipProvider>
              <HintProvider>
                <OverlayStackProvider>
                <Toaster />
                <DeviceDetector />
                <CommandPaletteEnhanced />
                <OfflineIndicator />
                <InstallPrompt />
                {!isAuthPage && (
                  <KeyboardShortcutsHelp open={atalhosAbertos} onOpenChange={setAtalhosAbertos} />
                )}
                  <RouteProgressBar />
                  <Routes location={location}>
                    {/* Item 458 (UX-002): rotas derivadas de src/routes/route-config.ts */}
                    {ROTAS_PUBLICAS.map((rota) => {
                      const Pagina = paginaDe(rota.componente);
                      return (
                        <Route key={rota.path} path={rota.path} element={<SuspenseWrapper><Pagina /></SuspenseWrapper>} />
                      );
                    })}

                    {/* Protected routes with layout */}
                    <Route element={<NavigationHistoryProvider><AppLayout /></NavigationHistoryProvider>}>
<<<<<<< HEAD
                      {/* Dashboard (item 51 — papel mínimo viewer) */}
                      <Route path="/" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><DashboardRedesigned /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/dashboard" element={<Navigate to="/" replace />} />
                      
                      {/* Security routes - Admin only */}
                      <Route path="/security" element={<ProtectedRoute requireMFA requiredRole="admin"><SuspenseWrapper><SecurityDashboardPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/roles" element={<ProtectedRoute requireMFA requiredRole="admin"><SuspenseWrapper><RolesPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/permissions" element={<ProtectedRoute requireMFA requiredRole="admin"><SuspenseWrapper><PermissionsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/ip-whitelist" element={<ProtectedRoute requireMFA requiredRole="admin"><SuspenseWrapper><IPWhitelistPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/rate-limiting" element={<ProtectedRoute requireMFA requiredRole="admin"><SuspenseWrapper><RateLimitDashboardPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/geo-blocking" element={<ProtectedRoute requireMFA requiredRole="admin"><SuspenseWrapper><GeoBlockingPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/password-reset-approvals" element={<ProtectedRoute requireMFA requiredRole="admin"><SuspenseWrapper><PasswordResetApprovalsPage /></SuspenseWrapper></ProtectedRoute>} />
                      
                      {/* Admin pages - Manager+ */}
                      <Route path="/system-health" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><SystemHealthPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/system-health-expanded" element={<Navigate to="/system-health" replace />} />
                      <Route path="/cache-status" element={<Navigate to="/cache-monitoring" replace />} />
                      <Route path="/cache-monitoring" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><CacheMonitoringPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/performance" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><PerformanceDashboardPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/slo" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><SLODashboardPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/job-queue" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><JobQueuePage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/error-monitoring" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><ErrorMonitoringPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/telemetria" element={<ProtectedRoute requireMFA requiredRole="admin"><SuspenseWrapper><AdminTelemetriaPage /></SuspenseWrapper></ProtectedRoute>} />
                      {/* Existing routes */}
                      <Route path="/orders" element={<ProtectedRoute requireMFA={false} requiredRole="operator"><SuspenseWrapper><OrdersPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/contacts" element={<ProtectedRoute requireMFA={false} requiredRole="operator"><SuspenseWrapper><ContactsPage /></SuspenseWrapper></ProtectedRoute>} />

                      <Route path="/drivers" element={<ProtectedRoute requireMFA={false} requiredRole="operator"><SuspenseWrapper><DriversPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/approvals" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><ApprovalsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/incidents" element={<ProtectedRoute requireMFA={false} requiredRole="operator"><SuspenseWrapper><IncidentsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/metrics" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><MetricsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/delivery-metrics" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><DeliveryMetricsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/alerts" element={<ProtectedRoute requireMFA={false} requiredRole="operator"><SuspenseWrapper><AlertsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/alert-configurations" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><AlertConfigurationsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/notification-history" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><NotificationHistoryPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/live-map" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><LiveMapPage /></SuspenseWrapper></ProtectedRoute>} />
                      {/* item 50 — /map é alias legado de /live-map; redireciona para a rota canônica */}
                      <Route path="/map" element={<Navigate to="/live-map" replace />} />
                      <Route path="/heatmap" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><HeatmapPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/sla" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><SLADashboardPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/risk-rules" element={<ProtectedRoute requiredRole="manager" requireMFA><SuspenseWrapper><RiskRulesPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/evaluations" element={<ProtectedRoute requireMFA={false} requiredRole="operator"><SuspenseWrapper><EvaluationsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/webhooks" element={<ProtectedRoute requiredRole="manager" requireMFA><SuspenseWrapper><WebhooksPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/settings/uapi" element={<ProtectedRoute requiredRole="manager" requireMFA><SuspenseWrapper><UAPISettingsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/settings/lalamove" element={<ProtectedRoute requiredRole="manager" requireMFA><SuspenseWrapper><LalamoveSettingsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/settings/maps" element={<ProtectedRoute requiredRole="manager" requireMFA><SuspenseWrapper><MapsSettingsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/settings/messaging" element={<ProtectedRoute requiredRole="admin" requireMFA><SuspenseWrapper><MessagingSettingsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/reports" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><ReportsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/reports/advanced" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><AdvancedReportsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/settings" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><SettingsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/profile" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><ProfilePage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/preferences" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><UserPreferencesPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/analytics" element={<ProtectedRoute requireMFA={false} requiredRole="viewer"><SuspenseWrapper><AnalyticsDashboardPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/external-data" element={<ProtectedRoute requiredRole="manager" requireMFA><SuspenseWrapper><ExternalDataPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/map-tools" element={<ProtectedRoute requireMFA={false} requiredRole="manager"><SuspenseWrapper><MapToolsPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/lalamove-quota" element={<ProtectedRoute requireMFA requiredRole="admin"><SuspenseWrapper><LalamoveQuotaPage /></SuspenseWrapper></ProtectedRoute>} />
                      <Route path="/lalamove-operacoes" element={<ProtectedRoute requireMFA={false} requiredRole="operator"><SuspenseWrapper><LalamoveOperationsPage /></SuspenseWrapper></ProtectedRoute>} />
=======
                      {ROTAS_INTERNAS.map((rota) => {
                        const Pagina = paginaDe(rota.componente);
                        return (
                          <Route
                            key={rota.path}
                            path={rota.path}
                            element={
                              <ProtectedRoute requireMFA={rota.requireMFA} requiredRole={rota.papel}>
                                <SuspenseWrapper><Pagina /></SuspenseWrapper>
                              </ProtectedRoute>
                            }
                          />
                        );
                      })}
                      {REDIRECIONAMENTOS.map(({ de, para }) => (
                        <Route key={de} path={de} element={<Navigate to={para} replace />} />
                      ))}
>>>>>>> b48fbe82 (feat(rotas): App.tsx passa a derivar as rotas do route-config (item 458))

                      {/* UX-018: 404 dentro do layout, para manter cabecalho, menu e breadcrumb */}
                      <Route path="*" element={<SuspenseWrapper><NotFound /></SuspenseWrapper>} />
                    </Route>
                  </Routes>
                </OverlayStackProvider>
              </HintProvider>
            </TooltipProvider>
          </AchievementsProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
    </MotionConfig>
  );
};

const App = () => {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
};

export default App;
