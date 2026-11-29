import { describe, expect, it } from 'vitest';
import { normalizeEvaluationResponse } from './useEvaluateDriver';

const entrada = { driverId: 'd-1', orderId: 'o-1', driverName: 'João' };

describe('normalizeEvaluationResponse', () => {
  it('mantém o envelope { evaluation, driver } da edge atual', () => {
    const envelope = {
      success: true,
      evaluation: {
        approved: false,
        requiresManualApproval: false,
        autoBlocked: true,
        riskAnalysis: { score: 10, level: 'CRITICAL', factors: [], reasons: ['blacklist'] },
        recommendation: 'TROCAR MOTORISTA IMEDIATAMENTE',
      },
      driver: { id: 'd-1', name: 'João', status: 'BLACKLIST', riskScore: 10, riskLevel: 'CRITICAL' },
    };

    expect(normalizeEvaluationResponse(envelope, entrada)).toBe(envelope);
  });

  it('traduz o formato achatado antigo sem perder bloqueio nem score', () => {
    const r = normalizeEvaluationResponse(
      {
        approved: false,
        requiresManualApproval: false,
        autoBlocked: true,
        riskScore: 8.5,
        riskLevel: 'CRITICAL',
        riskFactors: [],
        riskReasons: ['Motorista na BLACKLIST'],
        recommendation: 'TROCAR MOTORISTA IMEDIATAMENTE',
      },
      entrada,
    );

    expect(r.evaluation.autoBlocked).toBe(true);
    expect(r.evaluation.riskAnalysis.score).toBe(8.5);
    expect(r.evaluation.riskAnalysis.level).toBe('CRITICAL');
    expect(r.evaluation.riskAnalysis.reasons).toEqual(['Motorista na BLACKLIST']);
    expect(r.driver.name).toBe('João');
  });

  it('não estoura quando a edge devolve corpo vazio', () => {
    const r = normalizeEvaluationResponse(undefined, entrada);
    expect(r.evaluation.approved).toBe(false);
    expect(r.evaluation.riskAnalysis.score).toBe(0);
  });

  it('aprovação manual chega ao toast', () => {
    const r = normalizeEvaluationResponse(
      { approved: false, requiresManualApproval: true, autoBlocked: false, riskScore: 5, riskLevel: 'HIGH', recommendation: 'Revisar histórico' },
      entrada,
    );
    expect(r.evaluation.requiresManualApproval).toBe(true);
    expect(r.evaluation.recommendation).toBe('Revisar histórico');
  });
});
