export type ThemeMode = 'light' | 'dark' | 'auto' | 'scheduled';

export interface ScheduleSettings {
  enabled: boolean;
  /** "18:00" */
  darkModeStart: string;
  /** "06:00" */
  darkModeEnd: string;
  useSystemTheme: boolean;
}

export interface ThemeState {
  mode: ThemeMode;
  schedule: ScheduleSettings;
}

/** Chave global: e a que o Header, a Sidebar e o Toaster ja liam. */
export const THEME_KEY = 'lalamove-guardian-theme';
/** Chave legada, escrita so pela tela de preferencias antes da etapa 243. */
export const LEGACY_THEME_KEY = 'theme-settings';

export const THEME_MODES: ThemeMode[] = ['light', 'dark', 'auto', 'scheduled'];

export const defaultSchedule: ScheduleSettings = {
  enabled: false,
  darkModeStart: '18:00',
  darkModeEnd: '06:00',
  useSystemTheme: true,
};

function normalizarSchedule(bruto: unknown): ScheduleSettings {
  const s = (bruto ?? {}) as Partial<ScheduleSettings>;
  const hora = (valor: unknown, padrao: string) =>
    typeof valor === 'string' && /^\d{1,2}:\d{2}$/.test(valor) ? valor : padrao;
  return {
    enabled: s.enabled === true,
    darkModeStart: hora(s.darkModeStart, defaultSchedule.darkModeStart),
    darkModeEnd: hora(s.darkModeEnd, defaultSchedule.darkModeEnd),
    useSystemTheme: s.useSystemTheme !== false,
  };
}

function modoValido(valor: unknown): ThemeMode | null {
  return typeof valor === 'string' && (THEME_MODES as string[]).includes(valor)
    ? (valor as ThemeMode)
    : null;
}

export function lerThemeState(storage: Pick<Storage, 'getItem'> = localStorage): ThemeState {
  try {
    // Etapa 243: a chave legada guarda um objeto { mode, schedule }. Ler como
    // string simples daria modo invalido, cairia em 'auto' e o usuario perderia
    // o agendamento que acreditava ter salvo.
    const legado = storage.getItem(LEGACY_THEME_KEY);
    if (legado) {
      const dados = JSON.parse(legado) as Partial<ThemeState>;
      const mode = modoValido(dados.mode);
      if (mode) return { mode, schedule: normalizarSchedule(dados.schedule) };
    }
  } catch {
    // JSON corrompido: cai para a chave global.
  }
  try {
    return { mode: modoValido(storage.getItem(THEME_KEY)) ?? 'auto', schedule: defaultSchedule };
  } catch {
    return { mode: 'auto', schedule: defaultSchedule };
  }
}

export function salvarThemeState(state: ThemeState, storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(THEME_KEY, state.mode);
  storage.setItem(LEGACY_THEME_KEY, JSON.stringify(state));
}

/**
 * Verdadeiro quando o horario atual cai na janela escura. Aceita janela que
 * atravessa a meia-noite (18:00 -> 06:00).
 */
export function isInDarkModeSchedule(
  start: string,
  end: string,
  agora: Date = new Date(),
): boolean {
  const [startHour, startMin] = start.split(':').map(Number);
  const [endHour, endMin] = end.split(':').map(Number);
  const startMinutes = startHour * 60 + startMin;
  const endMinutes = endHour * 60 + endMin;
  if (!Number.isFinite(startMinutes) || !Number.isFinite(endMinutes)) return false;
  const currentMinutes = agora.getHours() * 60 + agora.getMinutes();
  if (startMinutes > endMinutes) {
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }
  return currentMinutes >= startMinutes && currentMinutes < endMinutes;
}

/**
 * Tema efetivo. `scheduled` sem agendamento habilitado cai no sistema, para nao
 * deixar a tela travada num modo que o usuario nao escolheu.
 */
export function resolverTema(
  state: ThemeState,
  systemTheme: 'light' | 'dark',
  agora: Date = new Date(),
): 'light' | 'dark' {
  if (state.mode === 'light') return 'light';
  if (state.mode === 'dark') return 'dark';
  if (state.mode === 'scheduled' && state.schedule.enabled) {
    return isInDarkModeSchedule(state.schedule.darkModeStart, state.schedule.darkModeEnd, agora)
      ? 'dark'
      : 'light';
  }
  return systemTheme;
}
