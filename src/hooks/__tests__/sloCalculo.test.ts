import { describe, it, expect } from 'vitest';
import { calcularDisponibilidade, calcularTaxaFalha } from '../sloCalculo';

// runtime_error_logs.occurrence_count agrega repetições do mesmo erro ao longo do
// tempo, não é evento de requisição: não pode entrar no numerador de falhas.
describe('disponibilidade do SLO', () => {
  it('erro de frontend não derruba a disponibilidade abaixo de zero', () => {
    const r = calcularDisponibilidade({ requests: 50, databaseErrors: 1, webhookErrors: 1, frontendErrors: 400 });
    expect(r.availability).toBeGreaterThanOrEqual(0);
    expect(r.availability).toBeCloseTo(96, 5);
  });

  it('taxa de falha conta só falhas que têm requisição correspondente', () => {
    const r = calcularDisponibilidade({ requests: 50, databaseErrors: 1, webhookErrors: 1, frontendErrors: 400 });
    expect(r.failureRate).toBeCloseTo(4, 5);
  });

  it('o erro de frontend continua reportado como fonte de falha', () => {
    const r = calcularDisponibilidade({ requests: 50, databaseErrors: 0, webhookErrors: 0, frontendErrors: 400 });
    expect(r.frontendErrors).toBe(400);
    expect(r.availability).toBe(100);
  });

  it('nunca passa de 100% nem fica negativo, mesmo com mais falhas que requisições', () => {
    const r = calcularDisponibilidade({ requests: 2, databaseErrors: 5, webhookErrors: 3, frontendErrors: 0 });
    expect(r.availability).toBe(0);
    expect(r.failureRate).toBe(100);
  });

  it('sem nenhuma requisição, disponibilidade é 100 e taxa de falha 0', () => {
    const r = calcularDisponibilidade({ requests: 0, databaseErrors: 0, webhookErrors: 0, frontendErrors: 0 });
    expect(r.availability).toBe(100);
    expect(r.failureRate).toBe(0);
  });

  it('a taxa de falha por requisição continua disponível para reuso', () => {
    expect(calcularDisponibilidade({ requests: 4, databaseErrors: 1, webhookErrors: 0, frontendErrors: 0 }).availability).toBeCloseTo(75, 5);
    expect(calcularTaxaFalha(4, 1)).toBeCloseTo(25, 5);
    expect(calcularTaxaFalha(0, 0)).toBe(0);
  });
});