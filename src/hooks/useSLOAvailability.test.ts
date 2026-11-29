import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { availabilityPercent, failureRatePercent } from '@/hooks/useSLOMetrics';

describe('availabilityPercent (A-044)', () => {
  it('nunca fica negativo nem passa de 100, mesmo com mais falhas que requisicoes', () => {
    expect(availabilityPercent(100, 150)).toBe(0);
    expect(availabilityPercent(100, 100)).toBe(0);
    expect(availabilityPercent(100, 0)).toBe(100);
  });

  it('calcula o percentual simples', () => {
    expect(availabilityPercent(200, 2)).toBe(99);
    expect(availabilityPercent(3, 1)).toBeCloseTo(66.667, 3);
  });

  it('sem requisicoes e 100 (nada falhou)', () => {
    expect(availabilityPercent(0, 0)).toBe(100);
    expect(availabilityPercent(0, 7)).toBe(100);
  });

  it('complementa a taxa de falha: os dois batem em 100', () => {
    for (const [req, fail] of [[100, 3], [200, 2], [0, 5], [50, 50]]) {
      expect(availabilityPercent(req, fail) + failureRatePercent(req, fail)).toBeCloseTo(100, 3);
    }
  });
});

describe('failureRatePercent', () => {
  it('nunca passa de 100', () => {
    expect(failureRatePercent(10, 999)).toBe(100);
    expect(failureRatePercent(100, 1)).toBe(1);
  });

  it('sem requisicoes e 0', () => {
    expect(failureRatePercent(0, 4)).toBe(0);
  });
});

describe('populacao alinhada entre numerador e denominador', () => {
  const src = readFileSync(resolve(__dirname, 'useSLOMetrics.ts'), 'utf-8');

  it('frontendErrors fica fora de totalFailures (ele nao compoe totalRequests)', () => {
    expect(src).toContain('const totalFailures = databaseErrors + webhookErrors;');
    expect(src).not.toContain('databaseErrors + webhookErrors + frontendErrors');
  });

  it('frontendErrors continua visivel em failureSources', () => {
    expect(src).toContain('failureSources: { databaseErrors, frontendErrors, webhookErrors }');
  });
});