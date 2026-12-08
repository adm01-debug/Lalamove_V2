import { Link, useLocation, matchPath } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { Truck, ChevronDown, Sparkles } from 'lucide-react';
import { BounceBadge } from '@/components/ui/micro-interactions';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useState, useEffect } from 'react';
import { BackButton } from '@/components/ui/back-button';
import { getHighestRole } from '@/lib/roles';
import { buildVisibleCategories, menuCategories } from '@/components/layout/sidebar-config';
import { usePermissions } from '@/hooks/usePermissions';
import { useSidebarCounts } from '@/hooks/useSidebarCounts';
import { useSidebarCountsRealtime } from '@/hooks/useRealtimeSubscriptions';


interface MobileSidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileSidebar({ open, onOpenChange }: MobileSidebarProps) {
  const location = useLocation();
  const [openCategories, setOpenCategories] = useState<string[]>(['main']);
  const { userRoles } = usePermissions();
  const userRole = getHighestRole(userRoles);
  const { unreadAlerts, pendingApprovals, openIncidents, refetchCounts } = useSidebarCounts();
  useSidebarCountsRealtime(refetchCounts);

  // Menu e recorte por papel vem de sidebar-config (fonte unica com o Sidebar desktop).
  const filteredCategories = buildVisibleCategories(userRole);

  // Auto-open category when active route is inside
  useEffect(() => {
    menuCategories.forEach(cat => {
      // eslint-disable-next-line react-hooks/immutability
      if (cat.items.some(item => isActive(item.path))) {
        setOpenCategories(prev => prev.includes(cat.id) ? prev : [...prev, cat.id]);
      }
    });
  }, [location.pathname]);

  // Etapa 148 (M-066): null = contagem indisponível (consulta falhou), não zero.
  const getBadgeCount = (badgeType?: string) => {
    const value =
      badgeType === 'alerts' ? unreadAlerts
      : badgeType === 'approvals' ? pendingApprovals
      : badgeType === 'incidents' ? openIncidents
      : null;
    return typeof value === 'number' && value > 0 ? value : 0;
  };

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return matchPath({ path, end: false }, location.pathname) !== null;
  };

  const toggleCategory = (categoryId: string) => {
    setOpenCategories(prev => 
      prev.includes(categoryId) 
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const handleNavigation = (_: string) => {
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[85vw] max-w-[320px] p-0 bg-background/95 backdrop-blur-xl">
        {/* Header */}
        <SheetHeader className="p-4 border-b border-border/30 relative">
          <div className="flex items-center gap-3">
            <BackButton variant="ghost" size="icon" className="md:hidden" />
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/20">
              <Truck className="w-5 h-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <SheetTitle className="font-bold text-foreground text-lg">Lalamove</SheetTitle>
                <Sparkles className="w-3.5 h-3.5 text-primary animate-pulse" />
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
              const hasActiveItem = category.items.some(item => isActive(item.path));
              const CategoryIcon = category.icon;

              return (
                <Collapsible
                  key={category.id}
                  open={isOpen}
                  onOpenChange={() => toggleCategory(category.id)}
                >
                  <CollapsibleTrigger className={cn(
                    "w-full flex items-center gap-2 px-3 py-2.5 rounded-lg transition-all touch-manipulation",
                    "text-muted-foreground active:bg-secondary/70",
                    hasActiveItem && "text-foreground font-medium bg-secondary/30"
                  )}>
                    <CategoryIcon className="w-4 h-4" />
                    <span className="flex-1 text-left text-sm font-medium">{category.label}</span>
                    <motion.div
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </motion.div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <motion.div 
                      className="ml-2 pl-3 border-l border-border/50 mt-1 space-y-0.5"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      {category.items.map((item) => {
                        const active = isActive(item.path);
                        const badgeCount = getBadgeCount(item.badgeType);
                        const showBadge = badgeCount > 0;

                        return (
                          <Link
                            key={item.id}
                            to={item.path}
                            onClick={() => handleNavigation(item.path)}
                            className={cn(
                              "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all touch-manipulation min-h-[44px]",
                              active 
                                ? "bg-primary/15 text-primary" 
                                : "text-muted-foreground active:bg-secondary/70"
                            )}
                          >
                            {active && (
                              <motion.div
                                layoutId="mobileActiveIndicator"
                                className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full bg-primary"
                                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                              />
                            )}
                            
                            <div className={cn(
                              "w-8 h-8 rounded-md flex items-center justify-center transition-all",
                              active ? "bg-primary/20" : "bg-secondary/50"
                            )}>
                              <item.icon className="w-4 h-4" />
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
                    </motion.div>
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
