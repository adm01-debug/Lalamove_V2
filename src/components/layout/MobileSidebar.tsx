import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Truck, ChevronDown, Sparkles } from 'lucide-react';
import { BounceBadge } from '@/components/ui/micro-interactions';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useOverlayRegistrado } from '@/hooks/navegacao';
import { useSaidaProtegida } from '@/components/layout/saida-protegida-contexto';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useState, useEffect, useRef } from 'react';
import { BackButton } from '@/components/ui/back-button';
import { getHighestRole } from '@/lib/roles';
import { buildVisibleCategories, menuCategories } from '@/components/layout/sidebar-config';
import { cadeiaDeAncestrais, rotaAtiva } from '@/routes/route-config';
import { usePermissions } from '@/hooks/usePermissions';
import { useSidebarCounts } from '@/hooks/useSidebarCounts';
import { useSidebarCountsRealtime } from '@/hooks/useRealtimeSubscriptions';
import { lerCategoriasAbertas, salvarCategoriasAbertas } from './preferencias-menu';
import { assinarUi, publicarUi } from '@/lib/uiChannel';
import { IndicadorItemAtivo } from '@/components/layout/IndicadorItemAtivo';


interface MobileSidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileSidebar({ open, onOpenChange }: MobileSidebarProps) {
  // UX-028: enquanto o drawer esta aberto, o Voltar fecha antes de navegar.
  useOverlayRegistrado(open, () => onOpenChange(false));
  const location = useLocation();
  const [openCategories, setOpenCategories] = useState<string[]>(lerCategoriasAbertas);
  // UX-106: guarda quem abriu a gaveta (botao do menu) e devolve o foco ao fechar.
  const gatilhoRef = useRef<HTMLElement | null>(null);
  const { userRoles } = usePermissions();
  const userRole = getHighestRole(userRoles);
  const { unreadAlerts, pendingApprovals, openIncidents, refetchCounts } = useSidebarCounts();
  useSidebarCountsRealtime(refetchCounts);

  // Menu e recorte por papel vem de sidebar-config (fonte unica com o Sidebar desktop).
  const filteredCategories = buildVisibleCategories(userRole);

  // Auto-open category when active route is inside
  useEffect(() => {
    menuCategories.forEach(cat => {
      if (cat.items.some(item => rotaAtiva(item.path, location.pathname))) {
        setOpenCategories(prev => prev.includes(cat.id) ? prev : [...prev, cat.id]);
      }
    });
  }, [location.pathname]);

  useEffect(() => {
    salvarCategoriasAbertas(openCategories);
  }, [openCategories]);

  // Item 658: categorias abertas sincronizam entre abas (desktop e menu mobile).
  useEffect(() => assinarUi((evento) => {
    if (evento.tipo === 'menu-categorias') setOpenCategories(evento.ids);
  }), []);

  // Etapa 148 (M-066): null = contagem indisponível (consulta falhou), não zero.
  const getBadgeCount = (badgeType?: string) => {
    const value =
      badgeType === 'alerts' ? unreadAlerts
      : badgeType === 'approvals' ? pendingApprovals
      : badgeType === 'incidents' ? openIncidents
      : null;
    return typeof value === 'number' && value > 0 ? value : 0;
  };

  // UX-050: pais declarados (ex.: /alerts quando se esta em /alert-configurations).
  const ancestraisAtivos = new Set(cadeiaDeAncestrais(location.pathname));
  // Item 620: a mesma regra do menu lateral e da barra inferior.
  const isActive = (path: string) => rotaAtiva(path, location.pathname);
  const isAncestral = (path: string) => !isActive(path) && ancestraisAtivos.has(path);

  const toggleCategory = (categoryId: string) => {
    const proximo = openCategories.includes(categoryId)
      ? openCategories.filter(id => id !== categoryId)
      : [...openCategories, categoryId];
    setOpenCategories(proximo);
    publicarUi({ tipo: 'menu-categorias', ids: proximo });
  };

  // Item 278: menu mobile pergunta antes de descartar formulario sujo.
  const { sairPara } = useSaidaProtegida();

  const handleNavigation = (path: string) => {
    onOpenChange(false);
    sairPara(path);
  };

  // UX-114: navegar a gaveta com as setas e Home/End, sem tabular item a item.
  // O handler fica em cada link/botao (nao no <nav>) para nao sequestrar teclas
  // de outros controles e nao violar a regra jsx-a11y de elemento interativo.
  const aoTeclarNoMenu = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const nav = e.currentTarget.closest('nav');
    if (!nav) return;
    const focaveis = Array.from(
      nav.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
    );
    if (focaveis.length === 0) return;
    const atual = focaveis.indexOf(document.activeElement as HTMLElement);
    let proximo: number;
    if (e.key === 'Home') proximo = 0;
    else if (e.key === 'End') proximo = focaveis.length - 1;
    else if (e.key === 'ArrowDown') proximo = atual < 0 ? 0 : (atual + 1) % focaveis.length;
    else proximo = atual < 0 ? focaveis.length - 1 : (atual - 1 + focaveis.length) % focaveis.length;
    e.preventDefault();
    focaveis[proximo].focus();
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-[85vw] max-w-[320px] p-0 bg-background/95 backdrop-blur-xl"
        onOpenAutoFocus={() => {
          gatilhoRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(evento) => {
          const gatilho = gatilhoRef.current;
          if (gatilho?.isConnected) {
            evento.preventDefault();
            gatilho.focus();
          }
        }}
      >
        {/* Header */}
        <SheetHeader className="p-4 border-b border-border/30 relative">
          <div className="flex items-center gap-3">
            <BackButton variant="ghost" size="icon" className="md:hidden" />
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/20">
              <Truck aria-hidden="true" className="w-5 h-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <SheetTitle className="font-bold text-foreground text-lg">Lalamove</SheetTitle>
                <Sparkles aria-hidden="true" className="w-3.5 h-3.5 text-primary animate-pulse" />
              </div>
              <p className="text-xs text-muted-foreground">Intelligence Hub</p>
            </div>
          </div>
        </SheetHeader>

        {/* Navigation */}
        <ScrollArea className="flex-1 h-[calc(100vh-80px)]">
          <nav aria-label="Navegação principal (mobile)" className="p-3 space-y-1">
            {filteredCategories.map((category) => {
              const isOpen = openCategories.includes(category.id);
              const hasActiveItem = category.items.some(item => isActive(item.path) || isAncestral(item.path));
              const CategoryIcon = category.icon;

              return (
                <Collapsible
                  key={category.id}
                  open={isOpen}
                  onOpenChange={() => toggleCategory(category.id)}
                >
                  <CollapsibleTrigger
                    onKeyDown={aoTeclarNoMenu}
                    className={cn(
                      "w-full flex items-center gap-2 px-3 py-2.5 rounded-lg transition-all touch-manipulation",
                      "text-muted-foreground active:bg-secondary/70",
                      hasActiveItem && "text-foreground font-medium bg-secondary/30"
                    )}>
                    <CategoryIcon className="w-4 h-4" />
                    <span className="flex-1 text-left text-sm font-medium">{category.label}</span>
                    <ChevronDown aria-hidden="true"
                      className={cn(
                        'w-4 h-4 transition-transform duration-200',
                        isOpen && 'rotate-180',
                      )}
                    />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div
                      className="ml-2 pl-3 border-l border-border/50 mt-1 space-y-0.5"
                    >
                      {category.items.map((item) => {
                        const active = isActive(item.path);
                        const ancestral = isAncestral(item.path);
                        const badgeCount = getBadgeCount(item.badgeType);
                        const showBadge = badgeCount > 0;

                        return (
                          <Link
                            key={item.id}
                            to={item.path}
                            onClick={(evento) => {
                              // Item 278: mesma pergunta do menu desktop.
                              evento.preventDefault();
                              handleNavigation(item.path);
                            }}
                            onKeyDown={aoTeclarNoMenu}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                              "flex items-center gap-[var(--nav-gap)] px-3 py-2.5 rounded-lg transition-all touch-manipulation min-h-[max(44px,var(--nav-item-h))] active:scale-[0.98] motion-reduce:transition-none relative",
                              active
                                ? "bg-primary/10 text-primary"
                                : ancestral
                                  ? "bg-secondary/40 text-foreground"
                                  : "text-muted-foreground active:bg-secondary/70"
                            )}
                          >
                            {active && <IndicadorItemAtivo orientacao="lateral" />}
                            
                            <div className={cn(
                              "w-[calc(var(--nav-icon)+12px)] h-[calc(var(--nav-icon)+12px)] rounded-md flex items-center justify-center transition-all",
                              active ? "bg-primary/20" : "bg-secondary/50"
                            )}>
                              <item.icon className="w-[var(--nav-icon)] h-[var(--nav-icon)]" />
                            </div>
                            
                            <span className="flex-1 text-sm font-medium">
                              {item.label}
                            </span>
                            
                            {showBadge && (
                                <BounceBadge 
                                  count={badgeCount}
                                  variant={item.badgeType === 'alerts' ? 'destructive' : item.badgeType === 'approvals' ? 'warning' : 'default'}
                                />
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
          </nav>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
