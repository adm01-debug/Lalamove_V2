import { describe, expect, it } from 'vitest';
import {
  atalhoDeVoltar,
  ehAtalhoDeVoltar,
  rotuloDoAtalho,
  temVoltar,
} from '@/hooks/useVoltarComAtalho';

function tecla(parcial: Partial<KeyboardEvent>) {
  return {
    key: 'ArrowLeft',
    altKey: false,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    ...parcial,
  };
}

describe('ehAtalhoDeVoltar (item 607 / UX-031)', () => {
  it('no Windows/Linux e Alt+Seta esquerda', () => {
    expect(ehAtalhoDeVoltar(tecla({ altKey: true }), 'outros')).toBe(true);
    expect(ehAtalhoDeVoltar(tecla({}), 'outros')).toBe(false);
    expect(ehAtalhoDeVoltar(tecla({ metaKey: true }), 'outros')).toBe(false);
  });

  it('no macOS e Cmd+Seta esquerda', () => {
    expect(ehAtalhoDeVoltar(tecla({ metaKey: true }), 'mac')).toBe(true);
    expect(ehAtalhoDeVoltar(tecla({ altKey: true }), 'mac')).toBe(false);
  });

  it('nao sequestra Ctrl+Seta (troca de area de trabalho) nem outras teclas', () => {
    expect(ehAtalhoDeVoltar(tecla({ altKey: true, ctrlKey: true }), 'outros')).toBe(false);
    expect(ehAtalhoDeVoltar(tecla({ key: 'ArrowRight', altKey: true }), 'outros')).toBe(false);
    expect(ehAtalhoDeVoltar(tecla({ key: 'a', altKey: true }), 'outros')).toBe(false);
    expect(ehAtalhoDeVoltar(tecla({ altKey: true, shiftKey: true }), 'outros')).toBe(false);
  });

  it('aria-keyshortcuts e rotulo do tooltip seguem o sistema', () => {
    expect(atalhoDeVoltar('outros')).toBe('Alt+ArrowLeft');
    expect(atalhoDeVoltar('mac')).toBe('Meta+ArrowLeft');
    expect(rotuloDoAtalho('outros')).toBe('Atalho: Alt + ←');
    expect(rotuloDoAtalho('mac')).toBe('Atalho: ⌘ ←');
  });

  it('tela raiz (sem pai no route-config) nao tem Voltar', () => {
    expect(temVoltar('/orders')).toBe(false);
    expect(temVoltar('/settings')).toBe(false);
    expect(temVoltar('/cache-status')).toBe(true);
    expect(temVoltar('/system-health-expanded')).toBe(true);
  });
});
