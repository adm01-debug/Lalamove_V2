import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  ChevronLeft,
  ChevronDown,
  LogOut,
  User,
  ChevronRight,
  Moon,
  Sun,
  Circle,
  Truck,
  Sparkles,
  Settings,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { usePrefetch } from '@/hooks/usePrefetch';
import {
  menuCategories,
  getRoleDisplayName,
  getRoleColor,
  buildVisibleCategories,
  type MenuItem,
} from './sidebar-config';
import { getHighestRole } from '@/lib/roles';
import { alcancaDestino } from '@/lib/shortcuts';
import { cadeiaDeAncestrais, rotaAtiva } from '@/routes/route-config';
import { usePermissions } from '@/hooks/usePermissions';
import { useSidebarCounts } from '@/hooks/useSidebarCounts';
import { useSidebarCountsRealtime } from '@/hooks/useRealtimeSubscriptions';
import { BounceBadge } from '@/components/ui/micro-interactions';
import { getDisplayName, getDisplayInitials } from '@/lib/user-display';
import { useSaidaProtegida } from '@/components/layout/saida-protegida-contexto';
import { assinarUi, publicarUi } from '@/lib/uiChannel';
import {
  lerCategoriasAbertas,
  lerMenuRecolhido,
  lerPreferenciaTablet,
  salvarCategoriasAbertas,
  salvarMenuRecolhido,
  salvarPreferenciaTablet,
} from './preferencias-menu';
import { IndicadorItemAtivo } from '@/components/layout/IndicadorItemAtivo';
import { useIsTablet } from '@/hooks/use-mobile';

export function Sidebar() {
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { getPrefetchProps } = usePrefetch();
  const isTablet = useIsTablet();
  const [preferenciaRecolhida, setPreferenciaRecolhida] = useState<boolean>(lerMenuRecolhido);
  const [preferenciaTablet, setPreferenciaTablet] = useState<boolean | null>(lerPreferenciaTablet);
  // Decisao 2.4 do plano de navegacao (etapa 185): no tablet (768–1023px) o
  // menu nasce recolhido, salvo escolha explicita feita nessa faixa. No
  // desktop vale a preferencia persistida de sempre (etapa 54).
  const collapsed = isTablet ? (preferenciaTablet ?? true) : preferenciaRecolhida;
  const alternarMenuLateral = () => {
    const proximo = !collapsed;
    if (isTablet) {
      setPreferenciaTablet(proximo);
      salvarPreferenciaTablet(proximo);
    } else {
      setPreferenciaRecolhida(proximo);
      salvarMenuRecolhido(proximo);
    }
    publicarUi({ tipo: 'menu-lateral', collapsed: proximo });
  };
  const [openCategories, setOpenCategories] = useState<string[]>(lerCategoriasAbertas);
  // Item 509 (UX-157): recolher/expandir o menu em uma aba vale para as outras.
  useEffect(() => assinarUi((evento) => {
    if (evento.tipo === 'menu-lateral') {
      setPreferenciaRecolhida(evento.collapsed);
      if (isTablet) setPreferenciaTablet(evento.collapsed);
    }
    // Item 658: categorias abertas/fechadas tambem acompanham nas outras abas.
    if (evento.tipo === 'menu-categorias') setOpenCategories(evento.ids);
  }), [isTablet]);
  const { userRoles } = usePermissions();
  const userRole = getHighestRole(userRoles);

  const getUserInitials = () => getDisplayInitials(user);

  const { unreadAlerts, pendingApprovals, openIncidents, refetchCounts } = useSidebarCounts();

  // Item 278 / UX-125: quem pergunta antes de sair com dado nao salvo e o
  // provider do layout; aqui so passamos a navegacao por ele.
  const { sairPara } = useSaidaProtegida();
  useSidebarCountsRealtime(refetchCounts);
  // UX-050: pais declarados (ex.: /alerts quando se esta em /alert-configurations).
  const ancestraisAtivos = new Set(cadeiaDeAncestrais(location.pathname));
  // Item 620: a mesma regra do menu mobile e da barra inferior.
  const isActive = (path: string) => rotaAtiva(path, location.pathname);
  const isAncestral = (path: string) => !isActive(path) && ancestraisAtivos.has(path);

  useEffect(() => {
    menuCategories.forEach((cat) => {
      if (cat.items.some((item) => rotaAtiva(item.path, location.pathname)))
        setOpenCategories((prev) => (prev.includes(cat.id) ? prev : [...prev, cat.id]));
    });
  }, [location.pathname]);

  useEffect(() => {
    salvarCategoriasAbertas(openCategories);
  }, [openCategories]);

  // Mapas de configuração — evitam ternários aninhados
  // Etapa 148 (M-066): null = contagem indisponível (consulta falhou), não zero.
  const badgeCounts: Record<string, number | null> = {
    alerts: unreadAlerts,
    approvals: pendingApprovals,
    incidents: openIncidents,
  };
  const badgeVariants: Record<string, 'destructive' | 'warning' | 'default'> = {
    alerts: 'destructive',
    approvals: 'warning',
    incidents: 'default',
  };
  // Badge só aparece com contagem confiável e maior que zero.
  const getBadgeCount = (badgeType?: string) => {
    const value = badgeType ? badgeCounts[badgeType] : null;
    return typeof value === 'number' && value > 0 ? value : 0;
  };
  const getBadgeVariant = (badgeType?: string) =>
    badgeType ? (badgeVariants[badgeType] ?? 'default') : 'default';

  const toggleCategory = (id: string) => {
    const proximo = openCategories.includes(id)
      ? openCategories.filter((i) => i !== id)
      : [...openCategories, id];
    setOpenCategories(proximo);
    publicarUi({ tipo: 'menu-categorias', ids: proximo });
  };
  // Etapa 135 (M-056): o recorte de menu por papel virou funcao pura para poder ser
  // testada importando o app. Antes so um teste que copiava a regra para dentro
  // dele (src/__tests__/improvements-validation.test.tsx) dizia cobrir isso.
  const filteredCategories = buildVisibleCategories(userRole);

  const renderMenuItem = (item: MenuItem) => {
    const active = isActive(item.path);
    const ancestral = isAncestral(item.path);
    const badgeCount = getBadgeCount(item.badgeType);
    const prefetchProps = getPrefetchProps(item.path);
    const link = (
      <Link
        key={item.id}
        to={item.path}
        {...prefetchProps}
        onClick={(evento) => {
          // Menu e a troca de tela mais usada: passa pelo bloqueio (item 278).
          evento.preventDefault();
          sairPara(item.path);
        }}
        aria-current={active ? 'page' : undefined}
        aria-label={
          collapsed ? `${item.label}${badgeCount > 0 ? ` (${badgeCount})` : ''}` : undefined
        }
        className={cn(
          'flex items-center gap-[var(--nav-gap)] px-3 py-2 min-h-[var(--nav-item-h)] rounded-lg transition-all duration-200 group relative active:scale-[0.98] motion-reduce:transition-none',
          active
            ? 'bg-primary/10 text-primary'
            : ancestral
              ? 'bg-secondary/40 text-foreground'
              : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground',
        )}
      >
        {active && <IndicadorItemAtivo orientacao="lateral" />}
        <div
          className={cn(
            'w-[calc(var(--nav-icon)+12px)] h-[calc(var(--nav-icon)+12px)] rounded-md flex items-center justify-center transition-all',
            active ? 'bg-primary/20' : 'bg-secondary/50 group-hover:bg-secondary',
          )}
        >
          <item.icon className="w-[var(--nav-icon)] h-[var(--nav-icon)]" />
        </div>
        {!collapsed && (
          <span
            className="flex-1 text-sm font-medium truncate animate-fade-in"
          >
            {item.label}
          </span>
        )}
        {!collapsed && badgeCount > 0 && (
          <BounceBadge count={badgeCount} variant={getBadgeVariant(item.badgeType)} />
        )}
        {collapsed && badgeCount > 0 && (
          <span aria-hidden data-badge={badgeCount} className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center text-xs font-bold rounded-full bg-destructive text-destructive-foreground">
            {badgeCount > 9 ? '9+' : badgeCount}
          </span>
        )}
      </Link>
    );
    if (!collapsed) return link;
    return (
      <Tooltip key={item.id}>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">
          <p>
            {item.label}
            {badgeCount > 0 ? ` · ${badgeCount}` : ''}
          </p>
        </TooltipContent>
      </Tooltip>
    );
  };

  const userDropdownContent = () => (
    <>
      <DropdownMenuLabel>
        <div className="flex flex-col space-y-1">
          <p className="text-sm font-medium">{getDisplayName(user) ?? user?.email ?? 'Usuário'}</p>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-success" />
            <p className="text-xs text-success">Online</p>
          </div>
        </div>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={() => sairPara('/profile')}>
        <User aria-hidden="true" className="mr-2 h-4 w-4" />
        Meu Perfil
      </DropdownMenuItem>
      {alcancaDestino('/settings', userRole) && (
        <DropdownMenuItem onClick={() => sairPara('/settings')}>
          <Settings aria-hidden="true" className="mr-2 h-4 w-4" />
          Configurações
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={toggleTheme}>
        {theme === 'dark' ? <Sun aria-hidden="true" className="mr-2 h-4 w-4" /> : <Moon aria-hidden="true" className="mr-2 h-4 w-4" />}
        {theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={signOut} className="text-destructive focus:text-destructive">
        <LogOut aria-hidden="true" className="mr-2 h-4 w-4" />
        Sair da Conta
      </DropdownMenuItem>
    </>
  );

  return (
    <aside
      className={cn(
        'relative flex flex-col h-screen border-r border-border/30 transition-all duration-300',
        collapsed ? 'w-20' : 'w-64',
      )}
      aria-label="Menu lateral de navegação"
    >
      <div className="absolute inset-0 bg-background/80 backdrop-blur-xl" />
      <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-accent/5 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-px bg-gradient-to-b from-primary/30 via-accent/20 to-info/30" />

      <div className="relative z-10 flex flex-col h-full">
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 h-16 border-b border-border/30">
          <div
            className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/20 transition-transform duration-200 hover:scale-105"
          >
            <Truck aria-hidden="true" className="w-5 h-5 text-primary" />
          </div>
          {!collapsed && (
            <div className="animate-fade-in">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-foreground text-lg">Lalamove</span>
                <Sparkles aria-hidden="true" className="w-3.5 h-3.5 text-primary animate-pulse" />
              </div>
              <p className="text-xs text-muted-foreground">Intelligence Hub</p>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav id="primary-nav" aria-label="Navegação principal" tabIndex={-1} className="flex-1 px-3 py-3 space-y-1 overflow-y-auto scrollbar-thin scrollbar-thumb-border">
          {filteredCategories.map((category) => {
            const isOpen = openCategories.includes(category.id);
            const hasActiveItem = category.items.some((item) => isActive(item.path) || isAncestral(item.path));
            const CategoryIcon = category.icon;
            if (collapsed)
              return (
                <div key={category.id} className="space-y-1">
                  {category.items.map(renderMenuItem)}
                </div>
              );
            return (
              <Collapsible
                key={category.id}
                open={isOpen}
                onOpenChange={() => toggleCategory(category.id)}
              >
                <CollapsibleTrigger
                  className={cn(
                    'w-full flex items-center gap-2 px-3 py-2 rounded-lg transition-all text-muted-foreground hover:bg-secondary/50 hover:text-foreground',
                    hasActiveItem && 'text-foreground font-medium',
                  )}
                >
                  <CategoryIcon className="w-4 h-4" aria-hidden="true" />
                  <span className="flex-1 text-left text-sm font-medium">{category.label}</span>
                  {/* Item 232: seta decorativa — quem anuncia aberto/fechado e o aria-expanded do trigger. */}
                  <ChevronDown
                    aria-hidden="true"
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
                    {category.items.map(renderMenuItem)}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </nav>

        {/* User */}
        <div className="border-t border-border/30">
          {collapsed ? (
            <div className="p-3 flex justify-center">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button aria-label="Menu da conta" variant="ghost" size="icon" className="relative h-10 w-10 rounded-full">
                    <Avatar className="h-10 w-10 border-2 border-primary/20">
                      <AvatarImage src="" alt={user?.email || 'User'} />
                      <AvatarFallback className="bg-primary/10 text-primary font-semibold text-sm">
                        {getUserInitials()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success border-2 border-background" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {userDropdownContent()}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="p-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="w-full flex items-center gap-3 p-2 rounded-xl bg-secondary/30 hover:bg-secondary/50 transition-all group">
                    <div className="relative">
                      <Avatar className="h-10 w-10 border-2 border-primary/20 transition-transform group-hover:scale-105">
                        <AvatarImage src="" alt={getDisplayName(user) ?? user?.email ?? 'User'} />
                        <AvatarFallback className="bg-primary/10 text-primary font-semibold text-sm">
                          {getUserInitials()}
                        </AvatarFallback>
                      </Avatar>
                      <span
                        className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success border-2 border-background animate-scale-in"
                      />
                    </div>
                    <div className="flex-1 text-left min-w-0">
                      <p
                        className="text-sm font-medium truncate text-foreground"
                        title={getDisplayName(user) ?? user?.email ?? 'Usuário'}
                      >
                        {getDisplayName(user) ?? user?.email ?? 'Usuário'}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <Circle aria-hidden="true" className={cn('h-2 w-2 fill-current', getRoleColor(userRole))} />
                        <p
                          className={cn('text-xs truncate', getRoleColor(userRole))}
                          title={getRoleDisplayName(userRole)}
                        >
                          {getRoleDisplayName(userRole)}
                        </p>
                      </div>
                    </div>
                    <ChevronRight aria-hidden="true" className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" side="right" className="w-56">
                  {userDropdownContent()}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>

        {/* Collapse */}
        <div className="p-3 border-t border-border/30">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={alternarMenuLateral}
                aria-expanded={!collapsed}
                aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
                className="w-full justify-center bg-secondary/30 hover:bg-secondary/50 rounded-lg"
              >
                <ChevronLeft aria-hidden="true"
                  className={cn(
                    'w-4 h-4 transition-transform duration-300',
                    collapsed && 'rotate-180',
                  )}
                />
                {!collapsed && (
                  <span className="ml-2 text-sm animate-fade-in">
                    Recolher
                  </span>
                )}
              </Button>
            </TooltipTrigger>
            {collapsed && (
              <TooltipContent side="right">
                <p>Expandir menu</p>
              </TooltipContent>
            )}
          </Tooltip>
        </div>
      </div>
    </aside>
  );
}
