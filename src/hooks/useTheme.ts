import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import {
  type ScheduleSettings,
  type ThemeMode,
  type ThemeState,
  defaultSchedule,
  THEME_MODES,
  lerThemeState,
  resolverTema,
  salvarThemeState,
} from './themeSettings';

export type { ThemeMode, ScheduleSettings, ThemeState } from './themeSettings';
export { isInDarkModeSchedule } from './themeSettings';

type ResolvedTheme = 'light' | 'dark';

function getSystemTheme(): ResolvedTheme {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

/**
 * Fonte unica do tema.
 *
 * Etapa 243 (M-119): havia dois hooks disputando a classe `dark` com chaves
 * diferentes (`lalamove-guardian-theme` string vs `theme-settings` objeto). O modo
 * "agendado" so existia no hook da tela de preferencias, entao ao navegar para
 * fora dela o tema voltava ao anterior. O agendamento agora mora aqui, na chave
 * global, e `useScheduledTheme` reexporta este hook.
 */
export function useTheme() {
  const { user } = useAuth();
  const { salvar: salvarPreferencias } = useUserPreferences();
  const [temaLocal, setThemeState] = useState<ThemeState>(() =>
    typeof window === 'undefined'
      ? { mode: 'auto', schedule: defaultSchedule }
      : lerThemeState(),
  );
  // Etapa 154: o tema tambem vai para o servidor, para nao se perder ao trocar
  // de computador.
  const preferencias = useQuery({
    queryKey: ['user_preferences', user?.id ?? 'anonimo'],
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    queryFn: async (): Promise<ThemeState | null> => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('user_preferences')
        .select('preferences')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error || !data) return null;
      const tema = (data.preferences as { theme?: ThemeState } | null)?.theme;
      if (!tema || !(THEME_MODES as string[]).includes(tema.mode)) return null;
      return { mode: tema.mode, schedule: { ...defaultSchedule, ...tema.schedule } };
    },
  });

  // O valor do servidor e a base; a mudanca feita nesta maquina fica por cima
  // ate o proximo carregamento. Nenhum setState dentro de efeito.
  const doServidor = preferencias.data ?? null;
  const [alterado, setAlterado] = useState(false);
  const themeState: ThemeState = alterado || !doServidor ? temaLocal : doServidor;
  const aplicarMudanca = useCallback((proxima: (anterior: ThemeState) => ThemeState) => {
    setAlterado(true);
    setThemeState(proxima);
  }, []);

  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);

  // Reavalia a janela agendada a cada minuto, mesmo com a tela de preferencias fechada.
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    if (themeState.mode !== 'scheduled') return;
    const interval = setInterval(() => setAgora(new Date()), 60_000);
    return () => clearInterval(interval);
  }, [themeState.mode]);

  const resolvedTheme: ResolvedTheme = resolverTema(themeState, systemTheme, agora);

  // Apply theme to document
  useEffect(() => {
    const root = document.documentElement;

    // Add transition class for smooth theme change
    root.classList.add('theme-transition');

    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    // Remove transition class after animation
    const timeout = setTimeout(() => {
      root.classList.remove('theme-transition');
    }, 300);

    return () => clearTimeout(timeout);
  }, [resolvedTheme]);

  // Persist preference
  useEffect(() => {
    salvarThemeState(themeState);
  }, [themeState]);

  const hidratado = Boolean(user?.id) && !preferencias.isLoading;

  useEffect(() => {
    if (!user?.id || !hidratado) return;
    const enviar = setTimeout(() => {
      // Grava pelo mesmo caminho do resto das preferencias: `preferences` e um
      // objeto unico, e escrever { theme } aqui apagaria idioma e acessibilidade.
      void salvarPreferencias({ theme: themeState });
    }, 800);
    return () => clearTimeout(enviar);
  }, [themeState, user?.id, hidratado, salvarPreferencias]);

  // Listen for system theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Keyboard shortcut: Ctrl+Shift+T toggles light -> dark -> auto
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        aplicarMudanca(prev => {
          const next: ThemeMode = prev.mode === 'auto' ? 'light' : prev.mode === 'light' ? 'dark' : 'auto';
          const labels = { auto: 'Automático', light: 'Claro', dark: 'Escuro' };
          const icons = { auto: '🌓', light: '☀️', dark: '🌙' };
          toast.success(`${icons[next]} Tema alterado`, {
            description: `Modo ${labels[next]} ativado`,
            duration: 2000,
          });
          return { ...prev, mode: next };
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [aplicarMudanca]);

  const setMode = useCallback((newMode: ThemeMode) => {
    aplicarMudanca(prev => ({ ...prev, mode: newMode }));
  }, [aplicarMudanca]);

  const toggleTheme = useCallback(() => {
    aplicarMudanca(prev => {
      const next: ThemeMode = prev.mode === 'auto' ? 'light' : prev.mode === 'light' ? 'dark' : 'auto';
      return { ...prev, mode: next };
    });
  }, [aplicarMudanca]);

  const setSchedule = useCallback((schedule: Partial<ScheduleSettings>) => {
    aplicarMudanca(prev => ({ ...prev, schedule: { ...prev.schedule, ...schedule } }));
  }, [aplicarMudanca]);

  const enableSchedule = useCallback((start: string, end: string) => {
    aplicarMudanca(prev => ({
      mode: 'scheduled',
      schedule: { ...prev.schedule, enabled: true, darkModeStart: start, darkModeEnd: end },
    }));
  }, [aplicarMudanca]);

  const disableSchedule = useCallback(() => {
    aplicarMudanca(prev => ({
      ...prev,
      mode: 'auto',
      schedule: { ...prev.schedule, enabled: false },
    }));
  }, [aplicarMudanca]);

  return {
    mode: themeState.mode,
    schedule: themeState.schedule,
    /** Tema efetivo (`theme` mantido para o Toaster e a Sidebar). */
    theme: resolvedTheme,
    resolvedTheme,
    systemTheme,
    setMode,
    toggleTheme,
    setSchedule,
    enableSchedule,
    disableSchedule,
    isDark: resolvedTheme === 'dark',
    isLight: resolvedTheme === 'light',
    isAuto: themeState.mode === 'auto',
    isScheduled: themeState.mode === 'scheduled',
  };
}
