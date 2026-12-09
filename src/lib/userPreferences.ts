import {
  type ThemeState,
  defaultSchedule,
  lerThemeState,
  salvarThemeState,
} from '@/hooks/themeSettings';
import {
  type AccessibilitySettings,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  getAccessibilitySettings,
} from '@/hooks/useAccessibilitySettings';

/**
 * Etapa 154 — preferencias do usuario no servidor.
 *
 * Antes desta etapa, tema, idioma e acessibilidade viviam so em localStorage:
 * trocar de computador (ou entrar em aba anonima) devolvia tudo ao padrao sem
 * aviso. O localStorage continua sendo a primeira leitura (instantanea, offline);
 * o servidor e a fonte que sobrevive a troca de maquina.
 *
 * O objeto e aberto de proposito: cada tela grava a sua chave e as demais
 * permanecem. Nada de tipo fechado, que obrigaria migration para cada ajuste novo.
 */
export interface UserPreferences {
  theme?: ThemeState;
  language?: string;
  accessibility?: AccessibilitySettings;
  [chave: string]: unknown;
}

export const IDIOMAS_SUPORTADOS = ['pt-BR', 'en', 'es'] as const;
export const CHAVE_IDIOMA = 'i18nextLng';

function objeto(valor: unknown): Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : {};
}

/**
 * Normaliza o que veio do banco. Campo invalido e descartado em vez de propagado,
 * para uma gravacao antiga nao travar a tela num modo que nao existe mais.
 */
export function normalizarPreferencias(bruto: unknown): UserPreferences {
  const dados = objeto(bruto);
  const saida: UserPreferences = {};

  const tema = objeto(dados.theme);
  if (typeof tema.mode === 'string') {
    const modos = ['light', 'dark', 'auto', 'scheduled'];
    if (modos.includes(tema.mode)) {
      const agenda = objeto(tema.schedule);
      saida.theme = {
        mode: tema.mode as ThemeState['mode'],
        schedule: {
          enabled: agenda.enabled === true,
          darkModeStart:
            typeof agenda.darkModeStart === 'string'
              ? agenda.darkModeStart
              : defaultSchedule.darkModeStart,
          darkModeEnd:
            typeof agenda.darkModeEnd === 'string'
              ? agenda.darkModeEnd
              : defaultSchedule.darkModeEnd,
          useSystemTheme: agenda.useSystemTheme !== false,
        },
      };
    }
  }

  if (typeof dados.language === 'string' && (IDIOMAS_SUPORTADOS as readonly string[]).includes(dados.language)) {
    saida.language = dados.language;
  }

  const acess = objeto(dados.accessibility);
  if (typeof acess.reducedMotion === 'string') {
    const motion = acess.reducedMotion;
    saida.accessibility = {
      ...DEFAULT_ACCESSIBILITY_SETTINGS,
      ...(acess as Partial<AccessibilitySettings>),
      reducedMotion: motion === 'on' || motion === 'off' || motion === 'auto' ? motion : 'auto',
    };
  }

  // Chaves desconhecidas passam intactas: outra tela pode depender delas.
  // As conhecidas que falharam na validacao ficam de fora (nao voltam no laco).
  const conhecidas = new Set(['theme', 'language', 'accessibility']);
  for (const [chave, valor] of Object.entries(dados)) {
    if (!conhecidas.has(chave)) saida[chave] = valor;
  }
  return saida;
}

/** Estado atual do navegador, no formato que vai para o banco. */
export function preferenciasLocais(
  storage: Pick<Storage, 'getItem'> = localStorage,
): UserPreferences {
  let language: string | undefined;
  try {
    const bruto = storage.getItem(CHAVE_IDIOMA);
    if (bruto && (IDIOMAS_SUPORTADOS as readonly string[]).includes(bruto)) language = bruto;
  } catch {
    // localStorage indisponivel: segue sem idioma
  }
  const preferencias: UserPreferences = {
    theme: lerThemeState(storage as Storage),
    accessibility: getAccessibilitySettings(),
  };
  if (language) preferencias.language = language;
  return preferencias;
}

/** Funde o que esta no navegador com o que veio do servidor (servidor vence). */
export function mesclarPreferencias(
  local: UserPreferences,
  servidor: UserPreferences,
): UserPreferences {
  return { ...local, ...servidor };
}

/**
 * Aplica as preferencias do servidor no navegador, para que os hooks que leem
 * localStorage na inicializacao ja encontrem o valor certo.
 */
export function aplicarPreferenciasNoNavegador(
  preferencias: UserPreferences,
  storage: Pick<Storage, 'setItem'> = localStorage,
): void {
  if (preferencias.theme) salvarThemeState(preferencias.theme, storage);
  if (preferencias.accessibility) {
    storage.setItem('accessibility_settings', JSON.stringify(preferencias.accessibility));
  }
  if (preferencias.language) storage.setItem(CHAVE_IDIOMA, preferencias.language);
}
