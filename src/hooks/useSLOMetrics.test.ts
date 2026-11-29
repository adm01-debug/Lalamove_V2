import { describe, it, expect } from 'vitest';
import { latencyBudgetConsumed, SLO_TARGETS } from '@/hooks/useSLOMetrics';

const alvo = SLO_TARGETS.latencyP95Ms; // 500

describe('latencyBudgetConsumed', () => {
  it('saudavel com p95 abaixo do alvo NAO aparece com 0% livre (era o bug)', () => {
    // 100 requisicoes: 95 logo abaixo do alvo e 5 acima — 5% de violacao,
    // exatamente o tolerado. O p95 (a 95a amostra) fica DENTRO do alvo, entao
    // o cartao dizia "Saudavel" e ao mesmo tempo "100% consumido / 0% livre".
    const duracoes = [
      ...Array.from({ length: 95 }, (_, i) => alvo - 10 - i),
      ...Array.from({ length: 5 }, () => alvo + 1000),
    ];
    const consumido = latencyBudgetConsumed(duracoes);
    expect(consumido).toBe(100);
    expect(100 - consumido).toBe(0);
  });

  it('saudavel com folga real mostra orcamento livre', () => {
    // p95 bem abaixo do alvo e so 1% acima: 20% do orcamento de 5%.
    const duracoes = [
      ...Array.from({ length: 99 }, () => 150),
      ...Array.from({ length: 1 }, () => alvo + 1),
    ];
    const consumido = latencyBudgetConsumed(duracoes);
    expect(consumido).toBe(20);
    expect(100 - consumido).toBe(80);
  });

  it('situacao saudavel deixa orcamento livre', () => {
    // 1% acima do alvo consome 20% de um orcamento de 5%.
    const duracoes = [
      ...Array.from({ length: 99 }, () => 100),
      ...Array.from({ length: 1 }, () => alvo + 1),
    ];
    expect(latencyBudgetConsumed(duracoes)).toBe(20);
  });

  it('todas dentro do alvo = 0% consumido', () => {
    expect(latencyBudgetConsumed([10, 200, alvo])).toBe(0);
  });

  it('sem amostras nao consome orcamento', () => {
    expect(latencyBudgetConsumed([])).toBe(0);
  });

  it('acima do tolerado satura em 999 e nao fica negativo', () => {
    const duracoes = Array.from({ length: 100 }, () => alvo + 1);
    const consumido = latencyBudgetConsumed(duracoes);
    expect(consumido).toBe(999);
    expect(Math.max(0, 100 - consumido)).toBe(0);
  });
});