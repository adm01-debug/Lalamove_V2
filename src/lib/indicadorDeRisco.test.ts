import { describe, expect, it } from 'vitest';
import {
  ROTULO_DO_NIVEL,
  nivelPorContagem,
  nivelPorImpacto,
  pesoDoNivel,
} from './indicadorDeRisco';

describe('A-FE-10: nivel de risco qualitativo', () => {
  it('marca BAIXO antes do limiar medio', () => {
    expect(nivelPorContagem(3, 4, 12)).toBe('BAIXO');
  });

  it('sobe para ALTO quando passa do limiar alto', () => {
    expect(nivelPorContagem(12, 4, 12)).toBe('ALTO');
  });

  it('limiar medio e inclusivo', () => {
    expect(nivelPorContagem(4, 4, 12)).toBe('MEDIO');
  });

  it('critico promove para CRITICO mesmo com contagem baixa', () => {
    expect(nivelPorContagem(1, 4, 12, true)).toBe('CRITICO');
  });

  it('nivelPorImpacto espelha o impacto sem inventar escala', () => {
    expect(nivelPorImpacto('critical')).toBe('CRITICO');
    expect(nivelPorImpacto('high')).toBe('ALTO');
    expect(nivelPorImpacto('medium')).toBe('MEDIO');
    expect(nivelPorImpacto('low')).toBe('BAIXO');
  });

  it('os rotulos nao tem percentual', () => {
    for (const rotulo of Object.values(ROTULO_DO_NIVEL)) {
      expect(rotulo).not.toContain('%');
    }
  });

  it('o peso ordena CRITICO acima de ALTO acima de MEDIO acima de BAIXO', () => {
    expect(pesoDoNivel('CRITICO')).toBeGreaterThan(pesoDoNivel('ALTO'));
    expect(pesoDoNivel('ALTO')).toBeGreaterThan(pesoDoNivel('MEDIO'));
    expect(pesoDoNivel('MEDIO')).toBeGreaterThan(pesoDoNivel('BAIXO'));
  });
});
