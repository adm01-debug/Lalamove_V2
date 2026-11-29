import { describe, expect, it } from 'vitest';
import { autoApprovalRate } from '@/hooks/useMetrics';

describe('autoApprovalRate (M-099)', () => {
  it('nao fica negativa quando a fila tem mais linhas que motoristas', () => {
    // 50 motoristas, 300 pedidos na fila de apenas 10 motoristas distintos
    const queue = Array.from({ length: 300 }, (_, i) => `driver-${i % 10}`);
    expect(autoApprovalRate(50, queue)).toBe(80);
  });

  it('conta motorista distinto, nao linha da fila', () => {
    // 4 linhas da fila, 2 motoristas distintos, 10 motoristas no total
    const queue = ['a', 'a', 'b', 'b'];
    expect(autoApprovalRate(10, queue)).toBeCloseTo(80, 5);
  });

  it('fila vazia = 100% de auto-aprovacao', () => {
    expect(autoApprovalRate(10, [])).toBe(100);
  });

  it('todos os motoristas passaram pela fila = 0%', () => {
    expect(autoApprovalRate(3, ['a', 'b', 'c', 'a'])).toBe(0);
  });

  it('nunca passa de 0 nem de 100 se a fila citar motorista inexistente', () => {
    expect(autoApprovalRate(2, ['x', 'y', 'z'])).toBe(0);
    expect(autoApprovalRate(5, ['ghost'])).toBe(80);
  });

  it('sem motoristas cadastrados devolve 0, nao NaN', () => {
    expect(autoApprovalRate(0, ['a'])).toBe(0);
  });

  it('ignora driver_id nulo', () => {
    expect(autoApprovalRate(4, [null, undefined, 'a'])).toBe(75);
  });
});
