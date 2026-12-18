import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertEvaluation } from '@/hooks/useEvaluateDriver';

const edge = readFileSync(resolve(__dirname, '../../supabase/functions/evaluate-driver/index.ts'), 'utf-8');
const hook = readFileSync(resolve(__dirname, './useEvaluateDriver.ts'), 'utf-8');

/** Payload real da edge (EvaluationResult plano). */
const REAL = {
  approved: false,
  requiresManualApproval: true,
  autoBlocked: false,
  riskScore: 7.5,
  riskLevel: 'HIGH',
  riskFactors: [],
  riskReasons: ['Histórico de falhas'],
  recommendation: 'Revisar manualmente',
};

describe('assertEvaluation (A-032)', () => {
  it('aceita o payload plano que a edge devolve', () => {
    expect(assertEvaluation(REAL)).toBe(REAL);
  });

  it('aceita o atalho de blacklist (riskScore 10, autoBlocked true)', () => {
    const blocked = { ...REAL, autoBlocked: true, approved: false, riskScore: 10, riskLevel: 'CRITICAL' };
    expect(assertEvaluation(blocked).autoBlocked).toBe(true);
  });

  it('recusa o envelope antigo inventado em vez de estourar TypeError', () => {
    // era este o formato que o hook esperava e que a edge nunca devolveu
    const envelope = { success: true, evaluation: { riskAnalysis: { score: 7.5, level: 'HIGH' } }, driver: { name: 'X' } };
    expect(() => assertEvaluation(envelope)).toThrow(/Resposta inesperada/);
  });

  it('recusa resposta vazia ou nula', () => {
    expect(() => assertEvaluation(null)).toThrow(/Resposta inesperada/);
    expect(() => assertEvaluation({})).toThrow(/Resposta inesperada/);
    expect(() => assertEvaluation({ riskScore: '7' })).toThrow(/Resposta inesperada/);
  });
});

describe('contrato evaluate-driver (estrutura)', () => {
  it('a edge continua devolvendo o objeto plano, sem envelope', () => {
    expect(edge).toContain('interface EvaluationResult');
    expect(edge).toContain('jsonResponse(result, 200');
  });

  it('o hook nao referencia mais o envelope riskAnalysis', () => {
    expect(hook).not.toContain('riskAnalysis');
    expect(hook).toContain('assertEvaluation(data)');
  });
});
