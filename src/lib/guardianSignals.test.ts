import { describe, expect, it } from 'vitest';
import { guardianAlert, isOffRoute, isStalled, stalledMinutes } from './guardianSignals';

const base = { status: 'ON_GOING' as const };

describe('guardianSignals', () => {
  it('tolerancia alta NAO marca motorista parado (o limiar e configuracao, nao medicao)', () => {
    // Antes: any limiar > 15 virava "Motorista Parado" para sempre.
    expect(isStalled({ ...base, stalled_threshold_minutes: 30, delay_minutes: 0 })).toBe(false);
    expect(guardianAlert({ ...base, stalled_threshold_minutes: 30, delay_minutes: 0 })).toBeNull();
  });

  it('tolerancia de 10 min recebe a marca quando o atraso chega nela', () => {
    expect(isStalled({ ...base, stalled_threshold_minutes: 10, delay_minutes: 12 })).toBe(true);
    expect(guardianAlert({ ...base, stalled_threshold_minutes: 10, delay_minutes: 12 }))
      .toEqual({ label: 'Motorista Parado' });
  });

  it('sem tolerancia cadastrada usa o padrao de 15 min', () => {
    expect(isStalled({ ...base, delay_minutes: 14 })).toBe(false);
    expect(isStalled({ ...base, delay_minutes: 15 })).toBe(true);
  });

  it('pedido encerrado nunca gera marca', () => {
    expect(isStalled({ status: 'COMPLETED', delay_minutes: 90, stalled_threshold_minutes: 5 })).toBe(false);
    expect(isOffRoute({ status: 'CANCELLED' }, false)).toBe(false);
    expect(guardianAlert({ status: 'COMPLETED', delay_minutes: 90 })).toBeNull();
  });

  it('desvio usa o ultimo ponto de rastreio, nao o limiar configurado', () => {
    expect(isOffRoute(base, false)).toBe(true);
    expect(isOffRoute(base, true)).toBe(false);
    expect(isOffRoute(base, null)).toBe(false);
    expect(isOffRoute(base, undefined)).toBe(false);
  });

  it('parado tem precedencia sobre desvio na marca unica', () => {
    expect(guardianAlert({ ...base, delay_minutes: 40, is_on_route: false })?.label).toBe('Motorista Parado');
  });

  it('stalledMinutes nunca reporta atraso negativo', () => {
    expect(stalledMinutes({ ...base, delay_minutes: -5 })).toBe(0);
    expect(stalledMinutes({ ...base, delay_minutes: null })).toBe(0);
  });
});
