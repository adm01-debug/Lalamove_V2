import { describe, expect, it } from 'vitest';
import { RISK_CRITICAL_FROM, RISK_HIGH_FROM, RISK_MEDIUM_FROM, riskLevelFromScore } from './riskLevel';

// Trava os numeros que a edge tambem usa (supabase/functions/_shared/risk.test.ts).
describe('riskLevelFromScore', () => {
  it('usa os cortes do documento de regras: 2,5 / 5 / 7,5', () => {
    expect([RISK_MEDIUM_FROM, RISK_HIGH_FROM, RISK_CRITICAL_FROM]).toEqual([2.5, 5, 7.5]);
  });

  it('classifica a mesma nota sempre na mesma faixa', () => {
    expect(riskLevelFromScore(0)).toBe('LOW');
    expect(riskLevelFromScore(2.4)).toBe('LOW');
    expect(riskLevelFromScore(2.5)).toBe('MEDIUM');
    expect(riskLevelFromScore(4.9)).toBe('MEDIUM');
    expect(riskLevelFromScore(5.2)).toBe('HIGH');
    expect(riskLevelFromScore(7.4)).toBe('HIGH');
    expect(riskLevelFromScore(7.6)).toBe('CRITICAL');
    expect(riskLevelFromScore(10)).toBe('CRITICAL');
  });
});
