import { useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Package, 
  Users, 
  Shield, 
  Bell, 
  Map,
  MoreHorizontal,
  Search,
  X,
  ArrowLeft
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useActiveAlerts } from '@/hooks/useActiveAlerts';
import { useApprovalStats } from '@/hooks/usePendingApprovals';

import { useState, useCallback } from 'react';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { usePrefetch } from '@/hooks/usePrefetch';
import { usePermissions } from '@/hooks/usePermissions';
import { getHighestRole, meetsRole, type AppRole } from '@/lib/roles';
import { menuCategories } from './sidebar-config';
import { destinoDeVoltar, rotaAtiva } from '@/routes/route-config';
import { acaoPrimariaDaRota } from '@/routes/acoes-primarias';
import { useNavigationHistory, useOverlayRegistrado, useOverlayStack } from '@/hooks/navegacao';
import { useSaidaProtegida } from '@/components/layout/saida-protegida-contexto';

interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  path: string;
  badge?: number;
  critical?: boolean;
  requiredRole?: AppRole;
}

// Etapa 258 (M-134): o drawer mobile tinha a sua própria tabela de itens e
// mostrava Aprovações, Webhooks, Regras de Risco e Configurações para todo
// mundo. Agora `requiredRole` de cada item vem da fonte única
// (sidebar-config), por path, e a lista só é montada depois do filtro de papel.
const roleByPath: Record<string, AppRole | undefined> = (() => {
  const map: Record<string, AppRole | undefined> = {};
  for (const category of menuCategories) {
    for (const item of category.items) {
      if (item.requiredRole) map[item.path] = item.requiredRole;
    }
  }
  return map;
})();

const requiredRoleFor = (path: string, fallback?: AppRole): AppRole | undefined =>
  roleByPath[path] ?? fallback;

interface MoreMenuItem {
  id: string;
  label: string;
  requiredRole?: AppRole;
  icon: React.ElementType;
  path: string;
  category: string;
}

const moreMenuItems: MoreMenuItem[] = [
  // Operações
  { id: 'incidents', label: 'Incidentes', icon: Shield, path: '/incidents', category: 'Operações', requiredRole: 'operator' },
  { id: 'evaluations', label: 'Avaliações', icon: Users, path: '/evaluations', category: 'Operações', requiredRole: 'operator' },
  { id: 'risk-rules', label: 'Regras de Risco', icon: Shield, path: '/risk-rules', category: 'Operações', requiredRole: 'manager' },
  
  // Analytics
  { id: 'metrics', label: 'Métricas', icon: LayoutDashboard, path: '/metrics', category: 'Analytics' },
  { id: 'delivery-metrics', label: 'Métricas Entregas', icon: Package, path: '/delivery-metrics', category: 'Analytics' },
  { id: 'sla', label: 'Dashboard SLA', icon: LayoutDashboard, path: '/sla', category: 'Analytics' },
  { id: 'heatmap', label: 'Mapa de Calor', icon: Map, path: '/heatmap', category: 'Analytics' },
  { id: 'reports', label: 'Relatórios', icon: Package, path: '/reports', category: 'Analytics' },
  
  // Configurações
  { id: 'alert-config', label: 'Config. Alertas', icon: Bell, path: '/alert-configurations', category: 'Sistema', requiredRole: 'manager' },
  { id: 'webhooks', label: 'Webhooks', icon: Package, path: '/webhooks', category: 'Sistema', requiredRole: 'manager' },
  { id: 'settings', label: 'Configurações', icon: LayoutDashboard, path: '/settings', category: 'Sistema', requiredRole: 'manager' },
];

export function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const [previous] = useNavigationHistory();
  const { fecharTopo } = useOverlayStack();
  // Item 278: barra inferior pergunta antes de descartar formulario sujo.
  const { sairPara } = useSaidaProtegida();
  const [moreOpen, setMoreOpen] = useState(false);
  useOverlayRegistrado(moreOpen, () => setMoreOpen(false));
  // quickActionsOpen removed
  const { getPrefetchProps } = usePrefetch();
  const acaoPrimaria = acaoPrimariaDaRota(location.pathname);
  
  const { userRoles } = usePermissions();
  const userRole = getHighestRole(userRoles);
  const can = (required?: AppRole) => meetsRole(userRole, required);

  // Etapa 258: as contagens só são consultadas para quem enxerga o item —
  // não adianta o viewer disparar query que a RLS já nega.
  const showApprovalTab = can('manager');
  const canSeeAlerts = can('operator');

  const { data: alerts } = useActiveAlerts({ enabled: canSeeAlerts });
  const { data: approvalStats } = useApprovalStats({ enabled: showApprovalTab });
  
  const unreadAlertsCount = alerts?.filter(a => !a.isRead).length || 0;
  const criticalAlertsCount = alerts?.filter(a => a.severity === 'CRITICAL' && !a.isRead).length || 0;
  const pendingApprovalsCount = approvalStats?.pending || 0;
  
  // Total badge count for "More" menu
  // totalBadges removed
  
  const isRoot = location.pathname === '/' || location.pathname === '/dashboard';

  // Main navigation items (max 5 for bottom nav)
  const mainNavItems: NavItem[] = ([
    { 
      id: isRoot ? 'dashboard' : 'back', 
      label: isRoot ? 'Home' : 'Voltar', 
      icon: isRoot ? LayoutDashboard : ArrowLeft, 
      path: isRoot ? '/' : '#back' 
    },
    { id: 'orders', label: 'Pedidos', icon: Package, path: '/orders', requiredRole: 'operator' },
    { id: 'approvals', label: 'Aprovações', icon: Shield, path: '/approvals', badge: pendingApprovalsCount, critical: pendingApprovalsCount >= 5, requiredRole: 'manager' },
    { id: 'alerts', label: 'Alertas', icon: Bell, path: '/alerts', badge: unreadAlertsCount, critical: criticalAlertsCount > 0, requiredRole: 'operator' },
    { id: 'more', label: 'Mais', icon: MoreHorizontal, path: '#more' },
  ] as NavItem[])
    .filter((item) => can(item.requiredRole))
    // Sem "Aprovações" no meio, os botões ficam melhor distribuídos.
    .map((item) => ({ ...item, requiredRole: item.requiredRole }));
  
  // Item 619/620: mesma regra dos menus laterais. `startsWith` acendia a aba
  // errada (/cache-status acendia Configuracoes, /orders/fila acendia Pedidos
  // mesmo quando a rota pertencia a outra secao).
  const isActive = (path: string) => rotaAtiva(path, location.pathname);

  const handleNavigation = useCallback((path: string) => {
    if (path === '#more') {
      setMoreOpen(true);
      return;
    }
    if (path === '#back') {
      // UX-028: o drawer "Mais" aberto e fechado antes de navegar.
      if (fecharTopo()) return;
      // UX-012/U1: pilha propria em vez de window.history.length, que conta a
      // sessao do navegador e fazia o Voltar sair do sistema em aba nova.
      navigate(destinoDeVoltar(location.pathname, previous));
      return;
    }
    sairPara(path);
    setMoreOpen(false);
  }, [sairPara, location.pathname, previous, fecharTopo, navigate]);

  // Group more menu items by category
  const visibleMoreMenuItems = moreMenuItems.filter((item) =>
    can(requiredRoleFor(item.path, item.requiredRole)),
  );

  const groupedMenuItems = visibleMoreMenuItems.reduce((acc, item) => {
    if (!acc[item.category]) {
      acc[item.category] = [];
    }
    acc[item.category].push(item);
    return acc;
  }, {} as Record<string, MoreMenuItem[]>);

  return (
    <>
      {/* Bottom Navigation Bar */}
      <nav aria-label="Navegação inferior" className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-background/95 backdrop-blur-xl border-t border-border/50 safe-area-bottom">
        <div className="flex items-stretch justify-around min-h-16 px-2">
          {mainNavItems.map((item) => {
            const active = item.path !== '#more' && isActive(item.path);
            const isMoreActive = item.path === '#more' && moreOpen;
            
            return (
              <button
                key={item.id}
                onClick={() => handleNavigation(item.path)}
                aria-current={active ? 'page' : undefined}
                aria-label={item.badge && item.badge > 0 ? `${item.label}, ${item.badge} pendências` : undefined}
                className={cn(
                  "flex flex-col items-center justify-center flex-1 min-h-16 min-w-0 py-1.5 px-1 relative transition-all duration-200",
                  "touch-manipulation active:scale-95",
                  (active || isMoreActive) ? "text-primary" : "text-muted-foreground"
                )}
              >
                {/* Active indicator */}
                {active && (
                  <div
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-primary rounded-b-full"
                  />
                )}
                
                {/* Icon with badge */}
                <div className="relative">
                  <item.icon className={cn(
                    "h-5 w-5 transition-transform duration-200",
                    (active || isMoreActive) && "scale-110"
                  )} />
                  
                  {/* Badge */}
                  {item.badge !== undefined && item.badge > 0 && (
                    <div
                      aria-hidden
                      className={cn(
                        "absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full text-xs font-bold animate-scale-in",
                        item.critical 
                          ? "bg-destructive text-destructive-foreground animate-pulse" 
                          : "bg-primary text-primary-foreground"
                      )}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </div>
                  )}
                </div>
                
                {/* Label */}
                <span className={cn(
                  "text-xs mt-0.5 font-medium w-full text-center leading-tight break-words",
                  (active || isMoreActive) && "text-primary font-semibold"
                )}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* More Menu Drawer */}
      <Drawer open={moreOpen} onOpenChange={setMoreOpen}>
        <DrawerContent className="max-h-[85vh]">
          <DrawerHeader className="border-b">
            <div className="flex items-center justify-between">
              <DrawerTitle>Menu</DrawerTitle>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Fechar menu"
                onClick={() => setMoreOpen(false)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </DrawerHeader>
          
          <div className="overflow-y-auto px-4 py-4 space-y-6">
            {/* Quick actions */}
            <div className="flex gap-2">
              {can('operator') && (
                <Button
                  variant="outline"
                  className="flex-1 h-12"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate('/drivers');
                  }}
                >
                  <Users className="h-4 w-4 mr-2" />
                  Motoristas
                </Button>
              )}
              <Button
                variant="outline"
                className="flex-1 h-12"
                onClick={() => {
                  setMoreOpen(false);
                  navigate('/map');
                }}
              >
                <Map className="h-4 w-4 mr-2" />
                Mapa ao Vivo
              </Button>
            </div>
            
            {/* Grouped menu items */}
            {Object.entries(groupedMenuItems).map(([category, items]) => (
              <div key={category}>
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                  {category}
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {items.map((item) => {
                    const active = isActive(item.path);
                    const prefetchHandlers = getPrefetchProps(item.path);
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleNavigation(item.path)}
                        aria-current={active ? 'page' : undefined}
                        {...prefetchHandlers}
                        className={cn(
                          "flex flex-col items-center justify-center p-3 rounded-xl transition-all duration-200",
                          "touch-manipulation active:scale-95",
                          active 
                            ? "bg-primary/10 text-primary border border-primary/20" 
                            : "bg-muted/50 hover:bg-muted text-foreground"
                        )}
                      >
                        <item.icon className="h-5 w-5 mb-1" />
                        <span className="text-xs font-medium text-center leading-tight">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            
            {/* Search button */}
            <Button
              variant="secondary"
              className="w-full h-12 mt-4"
              onClick={() => {
                setMoreOpen(false);
                // Trigger command palette
                const event = new KeyboardEvent('keydown', { 
                  key: 'k', 
                  metaKey: true,
                  ctrlKey: true 
                });
                document.dispatchEvent(event);
              }}
            >
              <Search className="h-4 w-4 mr-2" />
              Buscar em tudo
            </Button>
          </div>
          
          {/* Safe area padding */}
          <div className="h-8 safe-area-bottom" />
        </DrawerContent>
      </Drawer>

      {/* Floating Quick Action Button: executa a acao primaria da rota (etapa 82) */}
      {!moreOpen && can('operator') && acaoPrimaria && (
          <button
            type="button"
            className={cn(
              "fixed z-50 md:hidden animate-scale-in",
              "bottom-20 right-4",
              "w-14 h-14 rounded-full",
              "bg-primary text-primary-foreground",
              "shadow-lg shadow-primary/25",
              "flex items-center justify-center",
              "touch-manipulation active:scale-95",
              "transition-transform duration-200"
            )}
            onClick={() => document.dispatchEvent(new CustomEvent(acaoPrimaria.evento))}
            aria-label={acaoPrimaria.rotulo}
          >
            <acaoPrimaria.icone className="h-6 w-6" />
          </button>
        )}
    </>
  );
}
