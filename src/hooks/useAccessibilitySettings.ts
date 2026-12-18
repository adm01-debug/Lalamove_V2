import { useCallback, useEffect, useRef, useState } from 'react';
import { assinarUi, publicarUi } from '@/lib/uiChannel';

const STORAGE_KEY = 'accessibility_settings';

/**
 * Reduzir animacoes tem tres estados: 'auto' segue o sistema
 * (prefers-reduced-motion), 'on' forca a reducao, 'off' forca a animacao.
 */
export type MotionPreference = 'auto' | 'on' | 'off';

/**
 * Item 233: tres tamanhos de fonte da app. O CSS aplica o percentual em
 * `html[data-font-size]`; como Tailwind mede texto em rem, a tela inteira
 * (inclusive a navegacao) acompanha.
 */
export type FontSizePreference = 'small' | 'medium' | 'large';

const FONT_SIZES: readonly FontSizePreference[] = ['small', 'medium', 'large'];

export interface AccessibilitySettings {
  reducedMotion: MotionPreference;
  highContrast: boolean;
  fontSize: FontSizePreference;
  focusIndicators: boolean;
}

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  reducedMotion: 'auto',
  highContrast: false,
  fontSize: 'medium',
  focusIndicators: true,
};

export const getAccessibilitySettings = (): AccessibilitySettings => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<AccessibilitySettings> & {
        largerText?: boolean;
      };
      const motion = parsed.reducedMotion;
      // Quem tinha o antigo booleano "Texto maior" salvo continua com a fonte
      // grande: o valor legado vira `fontSize: 'large'` na primeira leitura.
      const fontSize = FONT_SIZES.includes(parsed.fontSize as FontSizePreference)
        ? (parsed.fontSize as FontSizePreference)
        : parsed.largerText === true
          ? 'large'
          : 'medium';
      // `fontSize` e recalculado abaixo; `largerText` e legado e nao pode sobreviver
      // no objeto salvo (senao volta a ser gravado no proximo save).
      const { largerText, fontSize: _fontSizeSalvo, ...restante } = parsed;
      void largerText;
      void _fontSizeSalvo;
      return {
        ...DEFAULT_ACCESSIBILITY_SETTINGS,
        ...restante,
        reducedMotion: motion === 'on' || motion === 'off' || motion === 'auto' ? motion : 'auto',
        fontSize,
      };
    }
  } catch {
    // localStorage indisponivel ou conteudo invalido: usa o padrao
  }
  return DEFAULT_ACCESSIBILITY_SETTINGS;
};

/**
 * Grava as preferencias em <html> para o CSS reagir.
 *
 * Exportada porque o ajuste salvo precisa valer **na abertura do app**: antes so
 * rodava dentro do efeito do hook, entao quem tinha reduzido animacao ou fonte
 * grande so via o efeito enquanto a tela de preferencias estava montada (QA-154).
 * Sem argumento, le o que esta salvo.
 */
export const applyAccessibility = (
  settings: AccessibilitySettings = getAccessibilitySettings(),
) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (settings.reducedMotion === 'auto') delete root.dataset.reducedMotion;
  else root.dataset.reducedMotion = settings.reducedMotion;

  root.dataset.highContrast = settings.highContrast ? 'true' : 'false';
  root.dataset.fontSize = settings.fontSize;
  root.dataset.focusIndicators = settings.focusIndicators ? 'true' : 'false';
};

export function useAccessibilitySettings() {
  const [settings, setSettings] = useState<AccessibilitySettings>(getAccessibilitySettings);
  const ultimoPublicado = useRef(JSON.stringify(settings));

  useEffect(() => {
    applyAccessibility(settings);
    const serializado = JSON.stringify(settings);
    try {
      localStorage.setItem(STORAGE_KEY, serializado);
    } catch {
      // sem persistencia: o ajuste vale para esta sessao
    }
    // Item 658 (etapa 161): outra aba precisa receber o novo tamanho de fonte,
    // contraste e movimento sem recarregar.
    if (serializado !== ultimoPublicado.current) {
      ultimoPublicado.current = serializado;
      publicarUi({ tipo: 'acessibilidade-alterada', settings });
    }
  }, [settings]);

  useEffect(
    () =>
      assinarUi((evento) => {
        if (evento.tipo !== 'acessibilidade-alterada') return;
        const serializado = JSON.stringify(evento.settings);
        ultimoPublicado.current = serializado;
        setSettings((prev) => (JSON.stringify(prev) === serializado ? prev : evento.settings));
      }),
    [],
  );

  const update = useCallback(
    <K extends keyof AccessibilitySettings>(key: K, value: AccessibilitySettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const resetToDefaults = useCallback(() => setSettings(DEFAULT_ACCESSIBILITY_SETTINGS), []);

  return { settings, update, resetToDefaults };
}
