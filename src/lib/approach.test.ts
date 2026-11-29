import { describe, expect, it } from 'vitest';
import { validateApproachEta, validateApproachRadius } from './approach';

describe('validateApproachRadius', () => {
  it('aceita vazio como padrao do sistema', () => {
    expect(validateApproachRadius('')).toEqual({ valid: true, value: null });
    expect(validateApproachRadius('   ')).toEqual({ valid: true, value: null });
  });

  it('aceita valor dentro da faixa', () => {
    expect(validateApproachRadius('500')).toEqual({ valid: true, value: 500 });
    expect(validateApproachRadius('50')).toEqual({ valid: true, value: 50 });
    expect(validateApproachRadius('5000')).toEqual({ valid: true, value: 5000 });
  });

  it('recusa negativo, zero, fora da faixa e decimal', () => {
    for (const value of ['-100', '0', '49', '5001', '100.5', 'abc']) {
      const result = validateApproachRadius(value);
      expect(result.valid, value).toBe(false);
    }
  });
});

describe('validateApproachEta', () => {
  it('aceita valor dentro da faixa e recusa o resto', () => {
    expect(validateApproachEta('5')).toEqual({ valid: true, value: 5 });
    expect(validateApproachEta('60')).toEqual({ valid: true, value: 60 });
    expect(validateApproachEta('0').valid).toBe(false);
    expect(validateApproachEta('-5').valid).toBe(false);
    expect(validateApproachEta('61').valid).toBe(false);
  });
});
