import { useCallback, useRef } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { fetchOrders } from './useRecentOrders';
import { fetchPendingApprovals } from './usePendingApprovals';
import { fetchDrivers } from './useDrivers';
import { fetchActiveAlerts } from './useActiveAlerts';
import { qk } from '@/lib/queryKeys';

// Map of paths to their lazy import functions
const pageImports: Record<string, () => Promise<unknown>> = {
  '/': () => import('@/pages/DashboardRedesigned'),
  '/orders': () => import('@/pages/OrdersPage'),
  '/drivers': () => import('@/pages/DriversPage'),
  '/approvals': () => import('@/pages/ApprovalsPage'),
  '/incidents': () => import('@/pages/IncidentsPage'),
  '/metrics': () => import('@/pages/MetricsPage'),
  '/delivery-metrics': () => import('@/pages/DeliveryMetricsPage'),
  '/alerts': () => import('@/pages/AlertsPage'),
  '/alert-configurations': () => import('@/pages/AlertConfigurationsPage'),
  '/notification-history': () => import('@/pages/NotificationHistoryPage'),
  '/map': () => import('@/pages/LiveMapPage'),
  '/live-map': () => import('@/pages/LiveMapPage'),
  '/heatmap': () => import('@/pages/HeatmapPage'),
  '/sla': () => import('@/pages/SLADashboardPage'),
  '/risk-rules': () => import('@/pages/RiskRulesPage'),
  '/evaluations': () => import('@/pages/EvaluationsPage'),
  '/webhooks': () => import('@/pages/WebhooksPage'),
  '/bitrix24': () => import('@/pages/Bitrix24Page'),
  '/reports': () => import('@/pages/ReportsPage'),
  '/settings': () => import('@/pages/SettingsPage'),
  '/security': () => import('@/pages/SecurityDashboardPage'),
  '/roles': () => import('@/pages/RolesPage'),
  '/permissions': () => import('@/pages/PermissionsPage'),
  '/ip-whitelist': () => import('@/pages/IPWhitelistPage'),
  '/rate-limiting': () => import('@/pages/RateLimitDashboardPage'),
  '/geo-blocking': () => import('@/pages/GeoBlockingPage'),
  '/password-reset-approvals': () => import('@/pages/PasswordResetApprovalsPage'),
  '/system-health': () => import('@/pages/SystemHealthPage'),
  '/cache-monitoring': () => import('@/pages/CacheMonitoringPage'),
  '/performance': () => import('@/pages/PerformanceDashboardPage'),
  '/job-queue': () => import('@/pages/JobQueuePage'),
  '/preferences': () => import('@/pages/UserPreferencesPage'),
  '/analytics': () => import('@/pages/AnalyticsDashboardPage'),
};

// Track which pages have been prefetched
const prefetchedPages = new Set<string>();

/**
 * Item 229: respeita economia de dados (Data Saver do Chrome/Android e
 * `prefers-reduced-data`). Baixar chunk de pagina que talvez nem seja aberta
 * consome franquia do celular do operador sem necessidade.
 */
function economyMode(): boolean {
  if (typeof navigator !== 'undefined') {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData === true) return true;
  }
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-data: reduce)').matches
  );
}

/**
 * Item 628 (UX-070): a rota declara a consulta principal que a tela faz, com a
 * mesma `queryKey` e o mesmo `queryFn` do hook — o `staleTime` de 10 s faz a
 * tela abrir com o dado já em cache em vez de skeleton. Chave que não casa com
 * a da tela não é reaproveitada; por isso os valores daqui saem dos mesmos
 * defaults (página 1, todos os status, sem busca).
 */
const pageQueries: Record<string, (qc: QueryClient) => Promise<unknown>> = {
  '/orders': (qc) => qc.prefetchQuery({ queryKey: ['recent-orders', 1, 'ALL', undefined, 20], queryFn: () => fetchOrders(1, 'ALL', undefined, 20) }),
  '/approvals': (qc) => qc.prefetchQuery({ queryKey: ['pending-approvals', 1], queryFn: () => fetchPendingApprovals(1) }),
  '/drivers': (qc) => qc.prefetchQuery({ queryKey: qk.drivers.all(), queryFn: fetchDrivers }),
  '/alerts': (qc) => qc.prefetchQuery({ queryKey: qk.alerts.active(), queryFn: fetchActiveAlerts }),
};

/**
 * Hook for intelligent page prefetching
 * Prefetches lazy-loaded pages when user hovers over navigation links
 */
export function usePrefetch() {
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queryClient = useQueryClient();
  
  /**
   * Prefetch a page by its path
   * Uses a small delay to avoid prefetching on quick mouse movements
   */
  const prefetch = useCallback((path: string) => {
    if (economyMode()) return;
    // Clear any existing timeout
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    
    // Use a small delay (100ms) to avoid prefetching on quick movements
    hoverTimeoutRef.current = setTimeout(() => {
      // Skip if already prefetched
      if (prefetchedPages.has(path)) {
        return;
      }
      
      const importFn = pageImports[path];
      if (importFn) {
        // Mark as prefetched immediately to prevent duplicate requests
        prefetchedPages.add(path);
        
        const carregar = () => {
          // Item 628: codigo e dado pelo mesmo caminho; falha em qualquer um dos
          // dois libera o caminho para nova tentativa.
          Promise.all([importFn(), pageQueries[path]?.(queryClient)])
            .catch(() => {
              prefetchedPages.delete(path);
            });
        };
        // Prefetch with low priority
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(carregar);
        } else {
          // Fallback for browsers without requestIdleCallback
          Promise.resolve().then(carregar);
        }
      }
    }, 100);
  }, [queryClient]);
  
  /**
   * Cancel pending prefetch (on mouse leave)
   */
  const cancelPrefetch = useCallback(() => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  }, []);
  
  /**
   * Get prefetch handlers for a link
   */
  const getPrefetchProps = useCallback((path: string) => ({
    onMouseEnter: () => prefetch(path),
    onMouseLeave: cancelPrefetch,
    onFocus: () => prefetch(path),
    onBlur: cancelPrefetch,
    onTouchStart: () => prefetch(path),
    onTouchCancel: cancelPrefetch,
  }), [prefetch, cancelPrefetch]);
  
  /**
   * Prefetch multiple pages at once (e.g., for visible navigation)
   */
  const prefetchMultiple = useCallback((paths: string[]) => {
    paths.forEach(path => {
      if (!prefetchedPages.has(path) && pageImports[path]) {
        prefetchedPages.add(path);
        const carregar = () => {
          Promise.all([pageImports[path]?.(), pageQueries[path]?.(queryClient)])
            .catch(() => {
              prefetchedPages.delete(path);
            });
        };
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(carregar, { timeout: 2000 });
        } else {
          setTimeout(carregar, 100);
        }
      }
    });
  }, [queryClient]);
  
  return {
    prefetch,
    cancelPrefetch,
    getPrefetchProps,
    prefetchMultiple,
    isPrefetched: (path: string) => prefetchedPages.has(path),
  };
}
