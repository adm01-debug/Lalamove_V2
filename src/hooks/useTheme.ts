import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { toast } from 'sonner';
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
import { assinarUi, publicarUi } from '@/lib/uiChannel';

export type { ThemeMode, ScheduleSettings, ThemeState } from './themeSettings';
export { isInDarkModeSchedule } from './themeSettings';

type ResolvedTheme = 'light' | 'dark';

function mesmoTema(a: ThemeState, b: ThemeState): boolean {
  return (
    a.mode === b.mode &&
    a.schedule.enabled === b.schedule.enabled &&
    a.schedule.darkModeStart === b.schedule.darkModeStart &&
    a.schedule.darkModeEnd === b.schedule.darkModeEnd &&
    a.schedule.useSystemTheme === b.schedule.useSystemTheme
  );
}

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
  // Etapa 154: o tema tambem vai para o servidor, para nao se perder ao trocar
  // de computador. A leitura passa pelo mesmo hook das outras preferencias: uma
  // segunda query com a mesma chave e outro formato entregava `{mode, schedule}`
  // onde o resto do app espera `{theme, language, accessibility}`.
  const {
    preferencias: preferenciasServidor,
    carregando: preferenciasCarregando,
    salvar: salvarPreferencias,
  } = useUserPreferences();
  const [temaLocal, setThemeState] = useState<ThemeState>(() =>
    typeof window === 'undefined'
      ? { mode: 'auto', schedule: defaultSchedule }
      : lerThemeState(),
  );

  // O valor do servidor e a base; a mudanca feita nesta maquina fica por cima
  // ate o proximo carregamento. Nenhum setState dentro de efeito.
  const temaDoServidor = preferenciasServidor.theme;
  const doServidor = useMemo<ThemeState | null>(() => {
    if (!temaDoServidor || !THEME_MODES.includes(temaDoServidor.mode)) return null;
    return {
      mode: temaDoServidor.mode,
      schedule: { ...defaultSchedule, ...temaDoServidor.schedule },
    };
  }, [temaDoServidor]);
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

  // Item 509 (UX-157): trocar o tema numa aba troca nas outras.
  const temaAtualRef = useRef<ThemeState>(themeState);
  useEffect(() => {
    temaAtualRef.current = themeState;
  }, [themeState]);
  const primeiraRenderizacaoRef = useRef(true);
  const origemRemotaRef = useRef(false);

  useEffect(() => {
    if (primeiraRenderizacaoRef.current) {
      primeiraRenderizacaoRef.current = false;
      return;
    }
    if (origemRemotaRef.current) {
      origemRemotaRef.current = false;
      return;
    }
    publicarUi({ tipo: 'tema-alterado', state: themeState });
  }, [themeState]);

  useEffect(() => assinarUi((evento) => {
    if (evento.tipo !== 'tema-alterado') return;
    if (mesmoTema(temaAtualRef.current, evento.state)) return;
    origemRemotaRef.current = true;
    aplicarMudanca(() => evento.state);
  }), [aplicarMudanca]);

  const hidratado = Boolean(user?.id) && !preferenciasCarregando;

  useEffect(() => {
    if (!user?.id || !hidratado) return;
    // Ja esta igual ao servidor: nao reenvia (o valor do servidor vira `themeState`,
    // entao sem esta guarda cada leitura agendaria um novo upsert).
    if (doServidor && mesmoTema(doServidor, themeState)) return;
    const enviar = setTimeout(() => {
      // Grava pelo mesmo caminho do resto das preferencias: `preferences` e um
      // objeto unico, e escrever { theme } aqui apagaria idioma e acessibilidade.
      void salvarPreferencias({ theme: themeState });
    }, 800);
    return () => clearTimeout(enviar);
  }, [themeState, doServidor, user?.id, hidratado, salvarPreferencias]);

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
