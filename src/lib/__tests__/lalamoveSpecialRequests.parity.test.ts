/**
 * A matriz de special requests da edge (`_shared/specialRequests.ts`) e a do
 * catálogo da tela precisam ser a MESMA lista. Quando divergiram, todo extra
 * pago escolhido na tela era descartado antes da cotação em CAR, VAN,
 * UV_FIORINO e TRUCK330 — o preço saía sem o extra.
 */
import { describe, expect, it } from 'vitest';
import { SPECIAL_REQUESTS_BY_SERVICE } from '@/lib/lalamoveCatalog';
import { SERVICE_TYPES } from '@/types/lalamove';
import {
  SPECIAL_REQUESTS_BY_SERVICE as SHARED,
  SERVICE_TYPES as SHARED_TYPES,
  sanitizeSpecialRequests,
} from '../../../supabase/functions/_shared/specialRequests';

describe('matriz de special requests: tela x edge', () => {
  it('cobre exatamente as serviceTypes do catálogo', () => {
    expect([...SHARED_TYPES].sort()).toEqual([...SERVICE_TYPES].sort());
    expect(Object.keys(SHARED).sort()).toEqual([...SERVICE_TYPES].sort());
  });

  it('é idêntica, código por código, em todos os veículos', () => {
    for (const serviceType of SERVICE_TYPES) {
      expect(SHARED[serviceType], serviceType).toEqual(
        SPECIAL_REQUESTS_BY_SERVICE[serviceType],
      );
    }
  });

  it('não contém os códigos inventados da matriz antiga da edge', () => {
    const inventados = ['HELP_BUY', 'TOLL_FEE', 'ROUND_TRIP', 'DOOR_TO_DOOR', 'MOVING_SERVICE', 'LOADING_SERVICE'];
    const todos = Object.values(SHARED).flat();
    for (const codigo of inventados) expect(todos).not.toContain(codigo);
    for (const fantasma of ['MOTORCYCLE', 'MPV', 'TRUCK175']) {
      expect(SHARED).not.toHaveProperty(fantasma);
    }
  });
});

describe('sanitizeSpecialRequests', () => {
  it('preserva o extra pago escolhido na tela para CAR', () => {
    const r = sanitizeSpecialRequests('CAR', ['WAITING_TIME_030MIN', 'LOADING_1DRIVER_MAX030MIN']);
    expect(r.clean).toEqual(['WAITING_TIME_030MIN', 'LOADING_1DRIVER_MAX030MIN']);
    expect(r.dropped).toEqual([]);
  });

  it('preserva extras de VAN, UV_FIORINO e TRUCK330', () => {
    for (const [serviceType, extras] of [
      ['VAN', ['LOADING_1DRIVER1HELPER', 'WAITING_TIME_1']],
      ['UV_FIORINO', ['REFRIGERATED_VEHICLE']],
      ['TRUCK330', ['HOUSE_MOVING_MAX120MIN', 'LOADING_1DRIVER_MAX180MIN']],
    ] as const) {
      const r = sanitizeSpecialRequests(serviceType, extras);
      expect(r.clean, serviceType).toEqual([...extras]);
      expect(r.dropped, serviceType).toEqual([]);
    }
  });

  it('descarta (sem derrubar a cotação) código aceito por outro veículo', () => {
    const r = sanitizeSpecialRequests('LALAGO', ['THERMAL_BAG_1', 'LOADING_1DRIVER_MAX030MIN']);
    expect(r.clean).toEqual(['THERMAL_BAG_1']);
    expect(r.dropped).toEqual(['LOADING_1DRIVER_MAX030MIN']);
    expect(r.error).toBeUndefined();
  });

  it('recusa serviceType inexistente no catálogo BR', () => {
    const r = sanitizeSpecialRequests('MOTORCYCLE', ['THERMAL_BAG_1']);
    expect(r.error).toContain('MOTORCYCLE');
    expect(r.clean).toEqual([]);
  });

  it('sem extras devolve listas vazias', () => {
    expect(sanitizeSpecialRequests('CAR')).toEqual({ clean: [], dropped: [], incompatible: [] });
    expect(sanitizeSpecialRequests('CAR', [])).toEqual({ clean: [], dropped: [], incompatible: [] });
  });
});
