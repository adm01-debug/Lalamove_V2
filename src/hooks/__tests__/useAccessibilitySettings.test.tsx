import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  DEFAULT_ACCESSIBILITY_SETTINGS,
  applyAccessibility,
  getAccessibilitySettings,
  useAccessibilitySettings,
} from '../useAccessibilitySettings';

const STORAGE_KEY = 'accessibility_settings';
const root = document.documentElement;

const limparDataset = () => {
  delete root.dataset.reducedMotion;
  delete root.dataset.highContrast;
  delete root.dataset.largerText;
  delete root.dataset.focusIndicators;
};

describe('applyAccessibility na abertura do app (QA-154)', () => {
  beforeEach(() => {
    localStorage.clear();
    limparDataset();
  });

  it('aplica o que esta salvo sem a tela de preferencias montada', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ reducedMotion: 'on', highContrast: true, largerText: true, focusIndicators: false }),
    );
    applyAccessibility();
    expect(root.dataset.reducedMotion).toBe('on');
    expect(root.dataset.highContrast).toBe('true');
    expect(root.dataset.largerText).toBe('true');
    expect(root.dataset.focusIndicators).toBe('false');
  });

  it('sem nada salvo cai no padrao (animacao segue o sistema, sem contraste extra)', () => {
    applyAccessibility();
    expect(root.dataset.reducedMotion).toBeUndefined();
    expect(root.dataset.highContrast).toBe('false');
    expect(root.dataset.largerText).toBe('false');
    expect(root.dataset.focusIndicators).toBe('true');
  });

  it('voltar para motion auto limpa o atributo que o CSS le', () => {
    root.dataset.reducedMotion = 'on';
    applyAccessibility({ ...DEFAULT_ACCESSIBILITY_SETTINGS, reducedMotion: 'auto' });
    expect(root.dataset.reducedMotion).toBeUndefined();
  });

  it('o hook continua aplicando enquanto a tela de preferencias edita', () => {
    const { result } = renderHook(() => useAccessibilitySettings());
    act(() => result.current.update('largerText', true));
    expect(root.dataset.largerText).toBe('true');
    expect(getAccessibilitySettings().largerText).toBe(true);
  });

  it('main.tsx chama applyAccessibility antes de montar o React', () => {
    const main = readFileSync(join(process.cwd(), 'src/main.tsx'), 'utf8');
    const chamada = main.indexOf('applyAccessibility()');
    const montagem = main.indexOf('createRoot(');
    expect(chamada).toBeGreaterThan(-1);
    expect(montagem).toBeGreaterThan(-1);
    expect(chamada).toBeLessThan(montagem);
  });
});
