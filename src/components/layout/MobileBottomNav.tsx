import { Link, useLocation } from 'react-router-dom';
import { useTransicaoDeRota } from '@/hooks/useTransicaoDeRota';
import { ESTADO_VOLTA } from '@/lib/voltaNavegacao';
import { 
  LayoutDashboard, 
  Package, 
  Shield, 
  Bell, 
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
import { destinoDeVoltar, rotaAtiva } from '@/routes/route-config';
import { moreMenuItems, requiredRoleFor, type MoreMenuItem } from './more-menu-items';
import { acaoPrimariaDaRota } from '@/routes/acoes-primarias';
import { useNavigationHistory, useOverlayRegistrado, useOverlayStack } from '@/hooks/navegacao';
import { useSaidaProtegida } from '@/components/layout/saida-protegida-contexto';
import { useVoltarBloqueado } from '@/components/layout/voltar-bloqueado-contexto';
import { IndicadorItemAtivo } from '@/components/layout/IndicadorItemAtivo';
import { useExperiment } from '@/hooks/useExperiment';
import {
  EXPERIMENTO_FAB_MOBILE,
  VARIANTES_FAB_MOBILE,
  rotuloDoBraco,
  viaComAtribuicao,
} from '@/lib/experiment';
import { trackNavigation } from '@/services/navigationTelemetry';

interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  path: string;
  badge?: number;
  critical?: boolean;
  requiredRole?: AppRole;
}

export function MobileBottomNav() {
  const location = useLocation();
  // UX-060: o Voltar do menu inferior tambem troca de tela com View Transition.
  const navigate = useTransicaoDeRota();
  const [previous] = useNavigationHistory();
  const { fecharTopo } = useOverlayStack();
  // Item 278: barra inferior pergunta antes de descartar formulario sujo.
  const { sairPara } = useSaidaProtegida();
  const [moreOpen, setMoreOpen] = useState(false);
  useOverlayRegistrado(moreOpen, () => setMoreOpen(false));
  // quickActionsOpen removed
  const { getPrefetchProps } = usePrefetch();
  const acaoPrimaria = acaoPrimariaDaRota(location.pathname);
  // Etapa 180 (UX-180): A = FAB com acao primaria; B = sem FAB.
  const { atribuicao: atribuicaoDoFab } = useExperiment(EXPERIMENTO_FAB_MOBILE, VARIANTES_FAB_MOBILE);
  const fabVisivel = atribuicaoDoFab?.variante !== 'sem';
  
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

  const { bloqueado: voltarBloqueado } = useVoltarBloqueado();
  const handleNavigation = useCallback((path: string) => {
    if (path === '#more') {
      setMoreOpen(true);
      return;
    }
    if (path === '#back') {
      // Item 611 (UX-037): operacao em andamento trava o Voltar.
      if (voltarBloqueado) return;
      // UX-028: o drawer "Mais" aberto e fechado antes de navegar.
      if (fecharTopo()) return;
      // UX-012/U1: pilha propria em vez de window.history.length, que conta a
      // sessao do navegador e fazia o Voltar sair do sistema em aba nova.
      navigate(destinoDeVoltar(location.pathname, previous), { state: ESTADO_VOLTA });
      return;
    }
    sairPara(path);
    setMoreOpen(false);
  }, [sairPara, location.pathname, previous, fecharTopo, navigate, voltarBloqueado]);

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
            
            // Item 492: cada aba e um `<a href>` — Ctrl/clique abre em outra aba e o
            // leitor anuncia "link". "#more" e "#back" continuam botoes porque nao
            // navegam (abrem o drawer / voltam no historico).
            const abrir = (e: React.MouseEvent<HTMLElement>) => {
              e.preventDefault();
              handleNavigation(item.path);
            };
            const comuns = {
              onClick: abrir,
              'aria-current': active ? ('page' as const) : undefined,
              'aria-label': item.badge && item.badge > 0 ? `${item.label}, ${item.badge} pendências` : undefined,
              'aria-haspopup': item.path === '#more' ? ('dialog' as const) : undefined,
              'aria-expanded': item.path === '#more' ? moreOpen : undefined,
            };
            const classes = cn(
              "flex flex-col items-center justify-center flex-1 min-h-16 min-w-0 py-1.5 px-1 relative transition-all duration-200",
              "touch-manipulation active:scale-95",
              (active || isMoreActive) ? "text-primary" : "text-muted-foreground",
              (active || isMoreActive) && "bg-primary/10"
            );
            const conteudo = (
              <>
                {/* Active indicator */}
                {(active || isMoreActive) && <IndicadorItemAtivo orientacao="topo" />}

                {/* Icon with badge */}
                <div className="relative">
                  <item.icon className={cn(
                    "h-[var(--nav-icon)] w-[var(--nav-icon)] transition-transform duration-200",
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
              </>
            );

            return item.path.startsWith('#') ? (
              <button key={item.id} type="button" {...comuns} className={classes}>
                {conteudo}
              </button>
            ) : (
              <a key={item.id} href={item.path} {...comuns} className={classes}>
                {conteudo}
              </a>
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
                className="touch-target"
                aria-label="Fechar menu"
                onClick={() => setMoreOpen(false)}
              >
                <X aria-hidden="true" className="h-[var(--nav-icon)] w-[var(--nav-icon)]" />
              </Button>
            </div>
          </DrawerHeader>
          
          <div className="overflow-y-auto px-4 py-4 space-y-6">
            {/* Item 138: os atalhos fixos de Motoristas/Mapa sairam — agora o
                menu derivado ja traz as duas telas (com papel e icone da fonte). */}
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
                      <Link
                        key={item.id}
                        to={item.path}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          handleNavigation(item.path);
                        }}
                        aria-current={active ? 'page' : undefined}
                        {...prefetchHandlers}
                        className={cn(
                          "relative flex flex-col items-center justify-center p-3 rounded-xl transition-all duration-200",
                          "touch-manipulation active:scale-95 touch-target",
                          active 
                            ? "bg-primary/10 text-primary" 
                            : "bg-muted/50 hover:bg-muted text-foreground"
                        )}
                      >
                        <item.icon className="h-[var(--nav-icon)] w-[var(--nav-icon)] mb-1" />
                        {active && <IndicadorItemAtivo orientacao="topo" />}
                        <span className="text-xs font-medium text-center leading-tight">
                          {item.label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
            
            {/* Search button */}
            <Button
              variant="secondary"
              className="w-full h-12 mt-4 touch-target"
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
              <Search aria-hidden="true" className="h-4 w-4 mr-2" />
              Buscar em tudo
            </Button>
          </div>
          
          {/* Safe area padding */}
          <div className="h-8 safe-area-bottom" />
        </DrawerContent>
      </Drawer>

      {/* Floating Quick Action Button: executa a acao primaria da rota (etapa 82) */}
      {!moreOpen && fabVisivel && can('operator') && acaoPrimaria && (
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
            onClick={() => {
              // Etapa 178/180: o uso do FAB leva o braco do experimento no evento.
              trackNavigation({
                event: 'fab_click',
                from_path: location.pathname,
                via: viaComAtribuicao('fab', atribuicaoDoFab),
                variante: atribuicaoDoFab ? rotuloDoBraco(atribuicaoDoFab) : undefined,
              });
              document.dispatchEvent(new CustomEvent(acaoPrimaria.evento));
            }}
            aria-label={acaoPrimaria.rotulo}
          >
            <acaoPrimaria.icone className="h-6 w-6" />
          </button>
        )}
    </>
  );
}
