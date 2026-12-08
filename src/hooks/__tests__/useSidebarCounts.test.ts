import { describe, expect, it } from 'vitest';
import { badgeCount } from '@/hooks/useSidebarCounts';

describe('badgeCount (M-066)', () => {
  it('devolve a contagem real quando a consulta deu certo', () => {
    expect(badgeCount({ data: 7, isError: false })).toBe(7);
  });

  it('zero real continua sendo zero, nao vira "indisponivel"', () => {
    expect(badgeCount({ data: 0, isError: false })).toBe(0);
  });

  it('falha na consulta nao vira zero: o badge some', () => {
    expect(badgeCount({ data: undefined, isError: true })).toBeNull();
  });

  it('falha mesmo com contagem velha em cache nao exibe o numero', () => {
    expect(badgeCount({ data: 5, isError: true })).toBeNull();
  });

  it('banco sem informar count nao afirma zero', () => {
    expect(badgeCount({ data: undefined, isError: false })).toBeNull();
  });
});
