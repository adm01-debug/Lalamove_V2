import { useLocation, Link, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Home,
  Star,
  Clock,
  MoreHorizontal,
  ArrowLeft,
  Bookmark,
  Copy,
  Share2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState, useEffect, useMemo, forwardRef } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  sectionConfig,
  pageQuickActions,
  seloDeSecaoAgrega,
  getRecentPages,
  saveRecentPage,
  getFavoritePages,
  toggleFavoritePage,
  isFavorite as checkIsFavorite,
  type BreadcrumbItem,
  type RecentPage,
  type FavoritePage,
} from './breadcrumb-config';
import { getHighestRole, meetsRole } from '@/lib/roles';
import { usePermissions } from '@/hooks/usePermissions';
import { ALIASES_DE_ROTA, breadcrumbDoPath, rotaPorPath } from '@/routes/route-config';
import { trilhaDoPath, useRouteMeta } from '@/hooks/useRouteMeta';

interface SmartBreadcrumbsProps {
  className?: string;
  showQuickActions?: boolean;
  showFavorites?: boolean;
  showRecent?: boolean;
  compact?: boolean;
}

export function SmartBreadcrumbs({
  className,
  showQuickActions = true,
  showFavorites = true,
  showRecent = true,
  compact = false,
}: SmartBreadcrumbsProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { userRoles } = usePermissions();
  const papelDoUsuario = getHighestRole(userRoles);
  // Item 475: atalho de recente/favorito não pode levar a rota que o papel não abre.
  const podeAbrir = (path: string) =>
    meetsRole(papelDoUsuario, rotaPorPath(path)?.requiredRole);
  const [recentPages, setRecentPages] = useState<RecentPage[]>([]);
  const [favoritePages, setFavoritePages] = useState<FavoritePage[]>([]);
  const [isFav, setIsFav] = useState(false);

  // Item 462: um so lugar resolve "onde estou" (alias, rotulo, secao, segmento).
  const meta = useRouteMeta();
  const currentPageInfo = { label: meta.label, description: meta.description };
  const quickActions = useMemo(() => pageQuickActions(meta.path), [meta.path]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecentPages(getRecentPages());
    setFavoritePages(getFavoritePages());
    setIsFav(checkIsFavorite(location.pathname));
    const timer = setTimeout(() => {
      saveRecentPage(location.pathname, currentPageInfo.label);
    }, 1000);
    return () => clearTimeout(timer);
  }, [location.pathname, currentPageInfo.label]);

  // Item 614 (UX-043): tela sem tela-pai nao ganha trilha — "Inicio > Pedidos"
  // some, porque o Dashboard ja esta no menu e no proprio Voltar.
  const temTelaPai = useMemo(() => {
    const canonico = ALIASES_DE_ROTA[location.pathname] ?? location.pathname;
    return Boolean(rotaPorPath(canonico)?.parent);
  }, [location.pathname]);

  const breadcrumbs = useMemo<BreadcrumbItem[]>(() => {
    const items: BreadcrumbItem[] = [{ label: 'Home', path: '/', icon: Home }];
    // UX-041: a trilha vem da cadeia de `parent` do route-config, não do split da
    // URL — `/cache-status` aparece sob Configurações mesmo sem morar em /settings.
    for (const rota of trilhaDoPath(location.pathname)) {
      items.push({
        label: rota.label,
        path: rota.path,
        section: rota.section,
        description: rota.description,
      });
    }
    return items;
  }, [location.pathname]);

  // Item 616: o selo da secao so aparece quando a trilha nao carrega a mesma informacao.
  const sectionInfo = useMemo(() => {
    if (!meta.section) return null;
    const pathsDaTrilha = breadcrumbs
      .filter((item) => !item.icon && item.path !== meta.path)
      .map((item) => item.path);
    return seloDeSecaoAgrega(meta.section, pathsDaTrilha) ? sectionConfig[meta.section] : null;
  }, [meta.section, meta.path, breadcrumbs]);

  const handleToggleFavorite = () => {
    const added = toggleFavoritePage(location.pathname, currentPageInfo.label);
    setIsFav(added);
    setFavoritePages(getFavoritePages());
    toast.success(added ? 'Página adicionada aos favoritos' : 'Página removida dos favoritos', {
      // UX-131: desfazer só faz sentido ao remover; ao adicionar o próprio
      // botão já desfaz.
      duration: 8000,
      action: added
        ? undefined
        : {
            label: 'Desfazer',
            onClick: () => {
              toggleFavoritePage(location.pathname, currentPageInfo.label);
              setIsFav(true);
              setFavoritePages(getFavoritePages());
            },
          },
    });
  };
  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Link copiado!');
  };
  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: currentPageInfo.label, url: window.location.href });
      } catch {
        // Item 256: usuario cancelou ou o share nativo nao esta disponivel — nada a recuperar.
      }
    } else {
      handleCopyLink();
    }
  };

  if (!temTelaPai || breadcrumbs.length <= 1) return null;

  if (compact)
    return (
      <CompactBreadcrumbs
        breadcrumbs={breadcrumbs}
        sectionInfo={sectionInfo}
        isFav={isFav}
        onToggleFavorite={handleToggleFavorite}
      />
    );

  return (
    <nav
      aria-label="Navegação estrutural"
      className={cn('flex items-center justify-between gap-4 animate-fade-in', className)}
    >
      <div className="flex items-center gap-2">
        {sectionInfo && (
          <Badge variant="outline" className={cn('text-xs font-medium', sectionInfo.color)}>
            {sectionInfo.label}
          </Badge>
        )}
        <ol className="flex items-center gap-0.5 text-sm">
          {breadcrumbs.map((item, index) => {
            const isLast = index === breadcrumbs.length - 1;
            const Icon = item.icon;
            // Item 615 (UX-044): trilha longa colapsa os intermediarios num menu "...",
            // mantendo sempre Home (primeiro) e a tela atual (ultimo) visiveis.
            if (breadcrumbs.length > 3 && index >= 1 && index < breadcrumbs.length - 1) {
              if (index > 1) return null;
              const ocultos = breadcrumbs.slice(1, -1);
              return (
                <li key="trilha-colapsada" className="flex items-center animate-fade-in">
                  <ChevronRight className="w-3.5 h-3.5 mx-1 text-muted-foreground/40" aria-hidden="true" />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Mostrar ${ocultos.length} itens ocultos da trilha`}
                      >
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {ocultos.map((oculto) => (
                        <DropdownMenuItem key={oculto.path} asChild>
                          <Link to={oculto.path}>{oculto.label}</Link>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            }
            return (
              <li
                key={item.path}
                aria-current={isLast ? 'page' : undefined}
                className="flex items-center animate-fade-in"
              >
                {index > 0 && (
                  <ChevronRight className="w-3.5 h-3.5 mx-1 text-muted-foreground/40" aria-hidden="true" />
                )}
                {isLast ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="flex items-center gap-1.5 font-medium text-foreground px-2 py-1 rounded-md bg-primary/10">
                        {Icon && <Icon className="w-3.5 h-3.5" />}
                        {item.label}
                      </span>
                    </TooltipTrigger>
                    {item.description && (
                      <TooltipContent side="bottom">
                        <p>{item.description}</p>
                      </TooltipContent>
                    )}
                  </Tooltip>
                ) : (
                  <Link
                    to={item.path}
                    className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground px-1.5 py-1 rounded-md transition-all duration-200 hover:bg-muted/50 active:scale-[0.98] motion-reduce:transition-none"
                  >
                    {Icon && <Icon className="w-3.5 h-3.5" />}
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
        {showFavorites && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={handleToggleFavorite}
              >
                <Star className={cn('w-3.5 h-3.5', isFav && 'fill-amber-400 text-amber-400')} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      <div className="flex items-center gap-1">
        {showQuickActions && quickActions.length > 0 && (
          <div className="hidden sm:flex items-center gap-1 mr-2">
            {quickActions.slice(0, 2).map((action) => (
              <Button
                key={action.path}
                asChild
                variant="ghost"
                size="sm"
                className="h-7 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <Link to={action.path}>
                  <action.icon className="w-3 h-3" />
                  {action.label}
                </Link>
              </Button>
            ))}
          </div>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Mais navegação" className="h-7 w-7">
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Ações da Página
            </DropdownMenuLabel>
            <DropdownMenuItem onClick={handleCopyLink}>
              <Copy className="w-4 h-4 mr-2" />
              Copiar Link
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleShare}>
              <Share2 className="w-4 h-4 mr-2" />
              Compartilhar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleToggleFavorite}>
              <Bookmark className={cn('w-4 h-4 mr-2', isFav && 'fill-current')} />
              {isFav ? 'Remover Favorito' : 'Adicionar Favorito'}
            </DropdownMenuItem>
            {showRecent && recentPages.some((p) => p.path !== location.pathname && podeAbrir(p.path)) && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  Páginas Recentes
                </DropdownMenuLabel>
                {recentPages
                  .filter((p) => p.path !== location.pathname && podeAbrir(p.path))
                  .slice(0, 3)
                  .map((page) => (
                    <DropdownMenuItem key={page.path} onClick={() => navigate(page.path)}>
                      {page.label}
                    </DropdownMenuItem>
                  ))}
              </>
            )}
            {showFavorites && favoritePages.some((p) => p.path !== location.pathname && podeAbrir(p.path)) && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Star className="w-3 h-3" />
                  Favoritos
                </DropdownMenuLabel>
                {favoritePages
                  .filter((p) => p.path !== location.pathname && podeAbrir(p.path))
                  .slice(0, 3)
                  .map((page) => (
                    <DropdownMenuItem key={page.path} onClick={() => navigate(page.path)}>
                      {page.label}
                    </DropdownMenuItem>
                  ))}
              </>
            )}
            {quickActions.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Ações Rápidas
                </DropdownMenuLabel>
                {quickActions.map((action) => (
                  <DropdownMenuItem key={action.path} onClick={() => navigate(action.path)}>
                    <action.icon className="w-4 h-4 mr-2" />
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
}

function CompactBreadcrumbs({
  breadcrumbs,
  sectionInfo,
  isFav,
  onToggleFavorite,
}: {
  breadcrumbs: BreadcrumbItem[];
  sectionInfo?: { label: string; color: string } | null;
  isFav: boolean;
  onToggleFavorite: () => void;
}) {
  const currentPage = breadcrumbs[breadcrumbs.length - 1];
  const parentPage = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : null;
  return (
    <nav aria-label="Navegação estrutural" className="flex items-center justify-between animate-fade-in">
      <div className="flex items-center gap-2">
        {parentPage && (
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-muted-foreground"
          >
            <Link to={parentPage.path}>
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{parentPage.label}</span>
            </Link>
          </Button>
        )}
        {sectionInfo && (
          <Badge variant="outline" className={cn('text-xs', sectionInfo.color)}>
            {sectionInfo.label}
          </Badge>
        )}
        <span className="font-medium" aria-current="page">{currentPage.label}</span>
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
        className="h-8 w-8"
        onClick={onToggleFavorite}
      >
        <Star className={cn('w-4 h-4', isFav && 'fill-amber-400 text-amber-400')} />
      </Button>
    </nav>
  );
}

export const MobileBreadcrumbs = forwardRef<HTMLElement, { className?: string }>(
  function MobileBreadcrumbs({ className }, ref) {
    // Item 462: titulo pelo route-config (nao pelo pedaco cru da URL).
    const meta = useRouteMeta();
    // Item 614: a trilha mobile repete a regra do desktop (sem tela-pai, sem trilha).
    if (!breadcrumbDoPath(meta.path).at(-1)?.parent) return null;
    const currentPage = meta.label;
    const sectionInfo = meta.section ? sectionConfig[meta.section] : null;
    return (
      <nav
        ref={ref}
        aria-label="Navegação"
        className={cn('flex items-center gap-2', className)}
      >
        {sectionInfo && (
          <Badge variant="outline" className={cn('text-xs shrink-0', sectionInfo.color)}>
            {sectionInfo.label}
          </Badge>
        )}
        <span title={currentPage} aria-current="page" className="font-medium truncate">{currentPage}</span>
      </nav>
    );
  },
);

export default SmartBreadcrumbs;
