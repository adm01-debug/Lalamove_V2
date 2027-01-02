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
import { AvisoPreviaSoLeitura } from "@/components/pwa/AvisoPreviaSoLeitura";
import { KeyboardShortcutsHelp } from "@/components/ui/keyboard-shortcuts-help";
import { HintProvider } from "@/components/ui/contextual-hints";
import { FallbackDeRota, RouteProgressBar } from "@/components/layout/RouteProgressBar";
import { NavV2Provider } from "@/hooks/NavV2Provider";
import { ExperimentsProvider } from "@/hooks/ExperimentsProvider";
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
const AprovacoesDeCorridaPage = lazyWithRetry(() => import('./pages/AprovacoesDeCorridaPage').then(m => ({ default: m.AprovacoesDeCorridaPage })));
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
  UAPISettingsPage,
  LalamoveSettingsPage,
  MapsSettingsPage,
  ExternalDataPage,
  OrdersPage,
  DriversPage,
  ContactsPage,
  LalamoveOperationsPage,
  ApprovalsPage,
  AprovacoesDeCorridaPage,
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
        <RouteProgressBar />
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
        <NavV2Provider>
        <AuthProvider>
          <ExperimentsProvider>
          <AchievementsProvider>
            <TooltipProvider>
              <HintProvider>
                <OverlayStackProvider>
                <Toaster />
                <DeviceDetector />
                <CommandPaletteEnhanced />
                <AvisoPreviaSoLeitura />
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

                      {/* UX-018: 404 dentro do layout, para manter cabecalho, menu e breadcrumb */}
                      <Route path="*" element={<SuspenseWrapper><NotFound /></SuspenseWrapper>} />
                    </Route>
                  </Routes>
                </OverlayStackProvider>
              </HintProvider>
            </TooltipProvider>
          </AchievementsProvider>
          </ExperimentsProvider>
        </AuthProvider>
        </NavV2Provider>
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
