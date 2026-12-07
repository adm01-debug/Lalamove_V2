import { describe, expect, it } from 'vitest';
import { defaultFilters } from '@/components/drivers/AdvancedFilters';
import { filtrosDaUrl, filtrosParaUrl } from '@/lib/driverFiltersUrl';

describe('filtros de motorista na URL', () => {
  it('filtros padrao geram URL vazia e voltam padrao', () => {
    expect(filtrosParaUrl(defaultFilters)).toBe('');
    expect(filtrosDaUrl('')).toEqual(defaultFilters);
    expect(filtrosDaUrl(null)).toEqual(defaultFilters);
  });

  it('ida e volta preserva todos os campos', () => {
    const filtros = {
      ...defaultFilters,
      riskScoreRange: [2, 7] as [number, number],
      ratingRange: [4, 5] as [number, number],
      minDeliveries: 10,
      maxDeliveries: 200,
      vehicleTypes: ['CAR', 'VAN'],
      hasIncidents: true,
      isWhitelisted: false,
      isBlacklisted: null,
    };
    expect(filtrosDaUrl(filtrosParaUrl(filtros))).toEqual(filtros);
  });

  it('descarta valor invalido sem quebrar a tela', () => {
    const f = filtrosDaUrl('risco:abc-def;nota:9-1;min:x;max:;veic:;inc:2');
    expect(f.riskScoreRange).toEqual(defaultFilters.riskScoreRange);
    expect(f.ratingRange).toEqual(defaultFilters.ratingRange);
    expect(f.minDeliveries).toBe(0);
    expect(f.maxDeliveries).toBeNull();
    expect(f.vehicleTypes).toEqual([]);
    expect(f.hasIncidents).toBeNull();
  });
});
