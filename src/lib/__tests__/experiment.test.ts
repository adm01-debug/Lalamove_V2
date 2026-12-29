import { describe, it, expect } from 'vitest';
import {
  hashDaAtribuicao,
  atribuirExperimento,
  viaComAtribuicao,
  rotuloDoBraco,
  EXPERIMENTO_ROTULO_VOLTAR,
  VARIANTES_ROTULO_VOLTAR,
  EXPERIMENTO_FAB_MOBILE,
  VARIANTES_FAB_MOBILE,
} from '@/lib/experiment';
import { resolverMarcacao } from '@/hooks/marcacaoDeExperimento';

describe('experimentos A/B de navegacao (etapa 178)', () => {
  it('hash e o FNV-1a de 32 bits conhecido (espelhado no SQL)', () => {
    expect(hashDaAtribuicao('')).toBe(2_166_136_261);
    expect(hashDaAtribuicao('a')).toBe(0xe40c292c);
    expect(hashDaAtribuicao('foobar')).toBe(0xbf9cf968);
  });

  it('o mesmo usuario cai sempre no mesmo braco', () => {
    const id = '3f2c1a9e-7b4d-4c8e-9a1f-2d5b6c7e8f90';
    const a = atribuirExperimento(EXPERIMENTO_ROTULO_VOLTAR, VARIANTES_ROTULO_VOLTAR, id);
    const b = atribuirExperimento(EXPERIMENTO_ROTULO_VOLTAR, VARIANTES_ROTULO_VOLTAR, id);
    expect(a).toEqual(b);
    expect(a?.marca).toBe(`back-button-label=${a?.variante}`);
  });

  it('divide ~50/50 entre os dois bracos em 10 mil usuarios', () => {
    let bracoB = 0;
    for (let i = 0; i < 10_000; i += 1) {
      const id = `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
      const atr = atribuirExperimento(EXPERIMENTO_FAB_MOBILE, VARIANTES_FAB_MOBILE, id);
      if (atr?.indice === 1) bracoB += 1;
    }
    expect(bracoB).toBeGreaterThan(4_700);
    expect(bracoB).toBeLessThan(5_300);
  });

  it('sem usuario ou sem variantes nao atribui', () => {
    expect(atribuirExperimento(EXPERIMENTO_FAB_MOBILE, VARIANTES_FAB_MOBILE, null)).toBeNull();
    expect(atribuirExperimento(EXPERIMENTO_FAB_MOBILE, VARIANTES_FAB_MOBILE, '')).toBeNull();
    expect(atribuirExperimento(EXPERIMENTO_FAB_MOBILE, [], 'u-1')).toBeNull();
  });

  it('monta o via composto e o rotulo legivel do braco', () => {
    const atr = atribuirExperimento(EXPERIMENTO_ROTULO_VOLTAR, VARIANTES_ROTULO_VOLTAR, 'u-1')!;
    expect(viaComAtribuicao('back-button', atr)).toBe(`back-button|back-button-label=${atr.variante}`);
    expect(viaComAtribuicao('back-button', null)).toBe('back-button');
    expect(rotuloDoBraco(atr)).toBe(`back-button-label: ${atr.variante.replace('+', ' + ')}`);
  });

  it('resolverMarcacao usa a atribuicao mais recente e nao muda nada sem ela', () => {
    const a = atribuirExperimento(EXPERIMENTO_ROTULO_VOLTAR, VARIANTES_ROTULO_VOLTAR, 'u-1')!;
    const b = atribuirExperimento(EXPERIMENTO_FAB_MOBILE, VARIANTES_FAB_MOBILE, 'u-1')!;
    expect(resolverMarcacao('programatico', [])).toEqual({
      via: 'programatico',
      experimento: null,
      variante: null,
      rotulo: null,
    });
    const m = resolverMarcacao('menu', [a, b]);
    expect(m.via).toBe(`menu|${b.marca}`);
    expect(m.experimento).toBe('fab-mobile');
    expect(m.variante).toBe(b.variante);
    expect(m.rotulo).toBe(rotuloDoBraco(b));
  });
});
