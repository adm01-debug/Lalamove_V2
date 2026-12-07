import { useCallback, useMemo } from 'react';
import { Sun, Moon, Monitor, Check, Sparkles, Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useTheme, ThemeMode } from '@/hooks/useTheme';
import { motion, AnimatePresence } from 'framer-motion';
import { SmartBreadcrumbs, MobileBreadcrumbs } from '@/components/ui/smart-breadcrumbs';
import { LanguageSelector } from '@/components/ui/language-selector';
import { BackButton } from '@/components/ui/back-button';
import { HeaderSearch } from '@/components/layout/header/HeaderSearch';
import { HeaderNotifications } from '@/components/layout/header/HeaderNotifications';
import { HeaderUser } from '@/components/layout/header/HeaderUser';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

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

/**
 * Etapa 108: o cabecalho deixou de ser um componente unico de ~370 linhas.
 * A busca, o sino de notificacoes (com a sua propria consulta) e o bloco do
 * usuario vivem em arquivos proprios, entao um alerta novo ou uma tecla na
 * busca nao re-renderizam o cabecalho inteiro.
 */
export function Header({ title, subtitle, onMenuClick }: HeaderProps) {
  const location = useLocation();
  const { mode, setMode, isDark } = useTheme();

  // Abre a paleta de comandos (busca global + navegacao) via o mesmo atalho
  // Ctrl/Cmd+K que o componente da paleta escuta.
  const openCommandPalette = useCallback(() => {
    const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform);
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: !isMac, metaKey: isMac, bubbles: true }),
    );
  }, []);

  const themeIcon = useMemo(() => {
    if (mode === 'auto') return <Monitor className="w-5 h-5 text-muted-foreground" />;
    return isDark ? <Moon className="w-5 h-5 text-info" /> : <Sun className="w-5 h-5 text-warning" />;
  }, [mode, isDark]);

  return (
    <header className="relative flex flex-col border-b border-border/50 bg-background/60 backdrop-blur-xl safe-area-top sticky top-0 z-50">
      {/* Gradient line at top */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      
      {/* Main header content */}
      <div className="flex items-center justify-between h-14 md:h-16 px-3 md:px-6 gap-2">
        {/* Left section: Menu + Title */}
        <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
          {/* Mobile menu button */}
          {onMenuClick && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onMenuClick}
              className="md:hidden h-10 w-10 shrink-0"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </Button>
          )}

          {/* Back Button & Title Section */}
          <div className="flex items-center gap-2 md:gap-4 min-w-0">
            <BackButton variant="ghost" size="icon" className="h-10 w-10" />
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-center gap-2 md:gap-3 min-w-0"
          >
            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 via-accent/20 to-info/20 items-center justify-center border border-primary/20 shadow-lg shadow-primary/5 shrink-0">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base md:text-xl font-bold bg-gradient-to-r from-foreground via-foreground to-muted-foreground bg-clip-text text-transparent truncate">
                {title}
              </h1>
              {subtitle && (
                <p title={subtitle} className="text-xs md:text-sm text-muted-foreground truncate hidden sm:block">{subtitle}</p>
              )}
            </div>
            </motion.div>
          </div>
        </div>

        {/* Right section: Actions */}
        <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
          <HeaderSearch onOpen={openCommandPalette} />

          {/* Theme Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="relative overflow-hidden rounded-xl bg-secondary/30 border border-border/30 hover:bg-secondary/50 hover:border-primary/30 transition-all duration-200 h-10 w-10"
                aria-label="Alterar tema"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={mode}
                    initial={{ y: -20, opacity: 0, rotate: -90 }}
                    animate={{ y: 0, opacity: 1, rotate: 0 }}
                    exit={{ y: 20, opacity: 0, rotate: 90 }}
                    transition={{ duration: 0.2, ease: 'easeInOut' }}
                  >
                    {themeIcon}
                  </motion.div>
                </AnimatePresence>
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
                    <Check className="w-4 h-4 text-primary" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Language Selector - Desktop only */}
          <div className="hidden md:block">
            <LanguageSelector />
          </div>

          <HeaderNotifications />

          <HeaderUser />
        </div>
      </div>
      
      {/* Smart Breadcrumbs - Desktop */}
      <div className="px-3 md:px-6 pb-2 hidden md:block">
        <SmartBreadcrumbs showQuickActions showFavorites showRecent />
      </div>
      
      {/* Mobile Breadcrumbs - only on deep pages */}
      {location.pathname !== '/' && location.pathname !== '/dashboard' && (
        <div className="px-3 pb-2 md:hidden">
          <MobileBreadcrumbs />
        </div>
      )}
    </header>
  );
}
