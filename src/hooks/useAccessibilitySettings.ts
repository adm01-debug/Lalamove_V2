import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'accessibility_settings';

/**
 * Reduzir animacoes tem tres estados: 'auto' segue o sistema
 * (prefers-reduced-motion), 'on' forca a reducao, 'off' forca a animacao.
 */
export type MotionPreference = 'auto' | 'on' | 'off';

export interface AccessibilitySettings {
  reducedMotion: MotionPreference;
  highContrast: boolean;
  largerText: boolean;
  focusIndicators: boolean;
}

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  reducedMotion: 'auto',
  highContrast: false,
  largerText: false,
  focusIndicators: true,
};

export const getAccessibilitySettings = (): AccessibilitySettings => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<AccessibilitySettings>;
      const motion = parsed.reducedMotion;
      return {
        ...DEFAULT_ACCESSIBILITY_SETTINGS,
        ...parsed,
        reducedMotion: motion === 'on' || motion === 'off' || motion === 'auto' ? motion : 'auto',
      };
    }
  } catch {
    // localStorage indisponivel ou conteudo invalido: usa o padrao
  }
  return DEFAULT_ACCESSIBILITY_SETTINGS;
};

/** Grava as preferencias em <html> para o CSS reagir. */
const applyAccessibility = (settings: AccessibilitySettings) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (settings.reducedMotion === 'auto') delete root.dataset.reducedMotion;
  else root.dataset.reducedMotion = settings.reducedMotion;

  root.dataset.highContrast = settings.highContrast ? 'true' : 'false';
  root.dataset.largerText = settings.largerText ? 'true' : 'false';
  root.dataset.focusIndicators = settings.focusIndicators ? 'true' : 'false';
};

export function useAccessibilitySettings() {
  const [settings, setSettings] = useState<AccessibilitySettings>(getAccessibilitySettings);

  useEffect(() => {
    applyAccessibility(settings);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // sem persistencia: o ajuste vale para esta sessao
    }
  }, [settings]);

  const update = useCallback(
    <K extends keyof AccessibilitySettings>(key: K, value: AccessibilitySettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const resetToDefaults = useCallback(() => setSettings(DEFAULT_ACCESSIBILITY_SETTINGS), []);

  return { settings, update, resetToDefaults };
}
