import { describe, expect, it } from 'vitest';
import { formatCurrency, formatDateTime, formatDayMonth, formatTime } from './format';

/** Intl usa espaco nao separavel depois do simbolo da moeda. */
const nb = (s: string) => s.replace(/\u00a0/g, ' ');

describe('formatCurrency', () => {
  it('usa a moeda do dado, nao BRL fixo', () => {
    expect(nb(formatCurrency(10, 'BRL'))).toBe('R$ 10,00');
    expect(nb(formatCurrency(10, 'USD'))).toBe('US$ 10,00');
    expect(nb(formatCurrency(10, 'eur'))).toBe('€ 10,00');
  });

  it('cai para BRL quando a moeda nao vem', () => {
    expect(nb(formatCurrency(10))).toBe('R$ 10,00');
    expect(nb(formatCurrency(10, null))).toBe('R$ 10,00');
  });

  it('trata nulo e invalido como zero', () => {
    expect(nb(formatCurrency(null))).toBe('R$ 0,00');
    expect(nb(formatCurrency(Number.NaN))).toBe('R$ 0,00');
  });
});

describe('formatDateTime', () => {
  const data = new Date(2026, 2, 12, 14, 5);

  it('mostra data e hora por padrao', () => {
    expect(formatDateTime(data)).toMatch(/^12\/03\/2026,? 14:05$/);
  });

  it('omite a hora quando comHora=false', () => {
    expect(formatDateTime(data, { comHora: false })).toBe('12/03/2026');
  });

  it('texto vazio quando nao ha data', () => {
    expect(formatDateTime(null)).toBe('\u2014');
    expect(formatDateTime('nao e data', { empty: 'Nunca' })).toBe('Nunca');
  });
});

describe('formatDayMonth / formatTime', () => {
  const data = new Date(2026, 2, 5, 9, 7).toISOString();

  it('dia e mes sem ano', () => {
    expect(formatDayMonth(data)).toBe('05/03');
  });

  it('hora local sem data', () => {
    expect(formatTime(new Date(2026, 2, 5, 9, 7))).toBe('09:07');
    expect(formatTime(null)).toBe('\u2014');
  });
});