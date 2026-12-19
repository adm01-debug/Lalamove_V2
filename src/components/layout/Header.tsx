import { useContext } from 'react';
import { QueryClientContext, useIsFetching, useIsMutating } from '@tanstack/react-query';
import { Sun, Moon, Monitor, Check, Menu, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme, ThemeMode } from '@/hooks/useTheme';
import { SmartBreadcrumbs, MobileBreadcrumbs } from '@/components/ui/smart-breadcrumbs';
import { LanguageSelector } from '@/components/ui/language-selector';
import { BackButton } from '@/components/ui/back-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HeaderSearch } from './HeaderSearch';
import { HeaderNotifications } from './HeaderNotifications';
import { HeaderUser } from './HeaderUser';
import { useHeaderActionsLista } from './header-actions-contexto';
import { useIsTablet } from '@/hooks/use-mobile';

/**
 * UX-072: indicador proprio de dados em atualizacao (buscas e gravacoes em
 * segundo plano), separado do indicador de navegacao entre telas.
 */
function IndicadorDadosAtualizando() {
  const buscando = useIsFetching();
  const gravando = useIsMutating();
  if (buscando + gravando === 0) return null;
  return (
    <span
      role="status"
      aria-live="polite"
      data-testid="indicador-dados-atualizando"
      title="Atualizando dados em segundo plano"
      className="inline-flex items-center gap-1.5 rounded-lg border border-border/40 bg-secondary/40 px-2 py-1 text-xs font-medium text-muted-foreground shrink-0"
    >
      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
      <span className="hidden sm:inline">Atualizando…</span>
    </span>
  );
}

interface HeaderProps {
  title: string;
  subtitle?: string;
  onMenuClick?: () => void;
}

const themeOptions: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'auto', label: 'Sistema', icon: Monitor },
];

export function Header({ title, subtitle, onMenuClick }: HeaderProps) {
  const { mode, setMode, isDark } = useTheme();
  const queryClient = useContext(QueryClientContext);
  const acoesDaPagina = useHeaderActionsLista();
  // Decisao 2.4 do plano de navegacao (etapa 185): no tablet (768–1023px) a
  // trilha e a compacta (pai + atual), sem Home nem atalhos.
  const isTablet = useIsTablet();

  return (
    <header className="relative flex flex-col border-b border-border/50 bg-background/60 backdrop-blur-xl safe-area-top sticky top-0 z-50">
      {/* Gradient line at top */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      
      {/* Main header content */}
      <div className="flex items-center justify-between min-h-[var(--header-h)] py-1 px-3 md:px-6 gap-2">
        {/* Left section: Menu + Title */}
        <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
          {/* Back Button & Title Section */}
          <div className="flex items-center gap-2 md:gap-4 min-w-0">
            <BackButton variant="ghost" size="icon" className="h-11 w-11 md:h-10 md:w-10" />

            {/* Mobile menu button */}
            {onMenuClick && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onMenuClick}
                className="md:hidden h-11 w-11 shrink-0"
                aria-label="Abrir menu"
              >
                <Menu aria-hidden="true" className="w-5 h-5" />
              </Button>
            )}
          <div className="flex items-center gap-2 md:gap-3 min-w-0 animate-fade-in">
            {/* UX-089: sem ícone decorativo ao lado do título */}
            <div className="min-w-[12rem] max-w-[45%] md:max-w-[40%] 2xl:max-w-[35%]">
              <h1
                data-titulo-da-rota
                tabIndex={-1}
                className="outline-none text-base md:text-xl font-bold text-foreground break-words leading-tight">
                {title}
              </h1>
              {subtitle && (
                <p title={subtitle} className="text-xs md:text-sm text-muted-foreground break-words leading-tight hidden sm:block">{subtitle}</p>
              )}
            </div>
            </div>
          </div>
        </div>

          {/* Theme Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="relative overflow-hidden rounded-xl bg-secondary/30 border border-border/30 hover:bg-secondary/50 hover:border-primary/30 transition-all duration-200 h-10 w-10"
                aria-label="Alterar tema"
              >
                <div key={mode} className="animate-scale-in">
                    {mode === 'auto' ? (
                      <Monitor aria-hidden="true" className="w-5 h-5 text-muted-foreground" />
                    ) : isDark ? (
                      <Moon aria-hidden="true" className="w-5 h-5 text-info" />
                    ) : (
                      <Sun aria-hidden="true" className="w-5 h-5 text-warning" />
                    )}
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 bg-background/95 backdrop-blur-xl border-border/50">
              {themeOptions.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  onClick={() => setMode(option.value)}
                  className="flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <option.icon className="w-4 h-4" />
                    <span>{option.label}</span>
                  </div>
                  {mode === option.value && (
                    <Check aria-hidden="true" className="w-4 h-4 text-primary" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Language Selector - compacto em tablet, completo em desktop largo */}
          <div className="hidden md:block min-[1700px]:hidden">
            <LanguageSelector variant="compact" />
          </div>
          <div className="hidden min-[1700px]:block">
            <LanguageSelector />
          </div>

          {/* Right section: Actions */}
          <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
            {queryClient ? <IndicadorDadosAtualizando /> : null}
            {acoesDaPagina.length > 0 ? (
              <div className="flex items-center gap-1.5" data-testid="header-acoes-da-pagina">
                {acoesDaPagina.map((acao, indice) => {
                  const Icone = acao.icon;
                  return (
                    <Button
                      key={`${acao.label}-${indice}`}
                      variant={acao.variant ?? 'default'}
                      size="sm"
                      className="px-2.5 sm:px-4"
                      onClick={acao.onClick}
                      disabled={acao.disabled}
                      carregando={acao.carregando}
                      aria-label={acao.ariaLabel ?? acao.label}
                    >
                      {Icone ? <Icone className="w-4 h-4" aria-hidden="true" /> : null}
                      <span className="hidden sm:inline">{acao.label}</span>
                    </Button>
                  );
                })}
              </div>
            ) : null}
            <HeaderSearch />

            <HeaderNotifications />

            <HeaderUser />
          </div>
        </div>

      {/* Smart Breadcrumbs - Desktop: item 627 reserva a altura mesmo sem trilha para o conteudo nao pular */}
      <div className="px-3 md:px-6 pb-2 hidden md:block min-h-[32px]">
        <SmartBreadcrumbs compact={isTablet} showQuickActions showFavorites showRecent />
      </div>

      {/* Mobile Breadcrumbs: sempre montado e com altura reservada (item 627) */}
      <div className="px-3 pb-2 md:hidden min-h-[32px]">
        <MobileBreadcrumbs />
      </div>
    </header>
  );
}
