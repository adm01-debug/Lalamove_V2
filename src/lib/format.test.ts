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
  // Instante explicito: 12/03/2026 14:05 em Sao Paulo (UTC-3), independente do
  // fuso da maquina que roda o teste (o CI roda em UTC).
  const data = new Date('2026-03-12T17:05:00Z');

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

describe('fuso da operacao (etapa 141)', () => {
  // 2026-01-02T01:30:00Z = 22:30 de 01/01 em Sao Paulo (UTC-3). Uma maquina em
  // UTC mostraria "02/01 01:30" -- data e hora erradas para a operacao.
  const instante = '2026-01-02T01:30:00Z';

  it('mostra a data de Sao Paulo, nao a do fuso da maquina', () => {
    expect(formatDateTime(instante)).toContain('01/01/2026');
    expect(formatDateTime(instante)).toContain('22:30');
  });

  it('o dia sozinho tambem segue Sao Paulo', () => {
    expect(formatDayMonth(instante)).toBe('01/01');
  });

  it('a hora sozinha tambem segue Sao Paulo', () => {
    expect(formatTime(instante)).toBe('22:30');
  });
});

describe('formatDayMonth / formatTime', () => {
  const data = '2026-03-05T12:07:00Z'; // 09:07 em Sao Paulo

  it('dia e mes sem ano', () => {
    expect(formatDayMonth(data)).toBe('05/03');
  });

  it('hora local sem data', () => {
    expect(formatTime(new Date('2026-03-05T12:07:00Z'))).toBe('09:07');
    expect(formatTime(null)).toBe('\u2014');
  });
});