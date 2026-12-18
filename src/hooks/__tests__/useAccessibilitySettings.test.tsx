import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { CHAVE_STORAGE_UI } from '@/lib/uiChannel';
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
  delete root.dataset.fontSize;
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
      JSON.stringify({ reducedMotion: 'on', highContrast: true, fontSize: 'large', focusIndicators: false }),
    );
    applyAccessibility();
    expect(root.dataset.reducedMotion).toBe('on');
    expect(root.dataset.highContrast).toBe('true');
    expect(root.dataset.fontSize).toBe('large');
    expect(root.dataset.focusIndicators).toBe('false');
  });

  it('sem nada salvo cai no padrao (animacao segue o sistema, sem contraste extra)', () => {
    applyAccessibility();
    expect(root.dataset.reducedMotion).toBeUndefined();
    expect(root.dataset.highContrast).toBe('false');
    expect(root.dataset.fontSize).toBe('medium');
    expect(root.dataset.focusIndicators).toBe('true');
  });

  it('voltar para motion auto limpa o atributo que o CSS le', () => {
    root.dataset.reducedMotion = 'on';
    applyAccessibility({ ...DEFAULT_ACCESSIBILITY_SETTINGS, reducedMotion: 'auto' });
    expect(root.dataset.reducedMotion).toBeUndefined();
  });

  it('o hook continua aplicando enquanto a tela de preferencias edita', () => {
    const { result } = renderHook(() => useAccessibilitySettings());
    act(() => result.current.update('fontSize', 'large'));
    expect(root.dataset.fontSize).toBe('large');
    expect(getAccessibilitySettings().fontSize).toBe('large');
  });

  it('item 233: os tres tamanhos de fonte viram data-font-size no html', () => {
    for (const tamanho of ['small', 'medium', 'large'] as const) {
      applyAccessibility({ ...DEFAULT_ACCESSIBILITY_SETTINGS, fontSize: tamanho });
      expect(root.dataset.fontSize).toBe(tamanho);
    }
  });

  it('item 233: quem tinha o antigo Texto maior salvo continua em fonte grande', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ largerText: true }));
    expect(getAccessibilitySettings().fontSize).toBe('large');
    applyAccessibility();
    expect(root.dataset.fontSize).toBe('large');
  });

  it('item 233: valor invalido salvo cai em medio', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ fontSize: 'gigante' }));
    expect(getAccessibilitySettings().fontSize).toBe('medium');
  });

  it('item 233: o CSS tem regra para os tres tamanhos e nao usa mais data-larger-text', () => {
    const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toContain("html[data-font-size='small']");
    expect(css).toContain("html[data-font-size='medium']");
    expect(css).toContain("html[data-font-size='large']");
    expect(css).not.toContain('data-larger-text');
  });

  it('main.tsx chama applyAccessibility antes de montar o React', () => {
    const main = readFileSync(join(process.cwd(), 'src/main.tsx'), 'utf8');
    const chamada = main.indexOf('applyAccessibility()');
    const montagem = main.indexOf('createRoot(');
    expect(chamada).toBeGreaterThan(-1);
    expect(montagem).toBeGreaterThan(-1);
    expect(chamada).toBeLessThan(montagem);
  });

  it('item 658: preferencias de acessibilidade mudadas em outra aba valem nesta sem recarregar', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    try {
      const { result } = renderHook(() => useAccessibilitySettings());
      const novas = { reducedMotion: 'on' as const, highContrast: true, fontSize: 'large' as const, focusIndicators: false };
      act(() => {
        window.dispatchEvent(new StorageEvent('storage', {
          key: CHAVE_STORAGE_UI,
          newValue: JSON.stringify({ tipo: 'acessibilidade-alterada', settings: novas }),
        }));
      });
      expect(result.current.settings).toEqual(novas);
      expect(root.dataset.fontSize).toBe('large');
      expect(root.dataset.reducedMotion).toBe('on');
      expect(getAccessibilitySettings().fontSize).toBe('large');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
